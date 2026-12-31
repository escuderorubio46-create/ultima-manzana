import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHost, resumeHost } from '../js/net/host.js';
import { turnOrder } from '../js/engine/order.js';
import { joinRoom } from '../js/net/guest.js';

function network() {
  const peers = new Map();
  const emitter = () => { const h = {}; return { on: (e, f) => { h[e] = f; }, emit: (e, x) => h[e]?.(x) }; };
  return id => {
    const peer = emitter();
    peer.connect = to => {
      const a = emitter(), b = emitter();
      const link = (from, dest) => {
        from.send = d => dest.emit('data', structuredClone(d));
        from.close = () => { from.emit('close'); dest.emit('close'); };
      };
      link(a, b); link(b, a);
      queueMicrotask(() => { peers.get(to).emit('connection', b); a.emit('open'); });
      return a;
    };
    peer.destroy = () => peers.delete(id);
    if (id) peers.set(id, peer);
    queueMicrotask(() => peer.emit('open'));
    return peer;
  };
}
const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const tick = () => new Promise(r => setTimeout(r, 0));

async function room(n = 4) {
  const peerFactory = network(), storage = memory();
  const host = createHost({ peerFactory, storage, name: 'Ana', onState() {}, probeMs: 10 });
  const guests = [];
  const join = async name => {
    const g = { name, errors: [] };
    g.api = joinRoom({ peerFactory, code: host.code, name, onState: v => { g.view = v; }, onError: m => g.errors.push(m) });
    await tick();
    return g;
  };
  for (let i = 1; i < n; i++) guests.push(await join(`J${i}`));
  return { host, guests, join, peerFactory, storage };
}
const config = { difficulty: 'easy', mission: 'salida', seed: 7 };

test('código de 5 letras sin O ni I', async () => {
  const { host } = await room(1);
  assert.match(host.code, /^[A-HJ-NP-Z]{5}$/);
});
test('unirse y recibir estado', async () => {
  const { host, guests } = await room();
  assert.ok(host.start(config).ok);
  assert.equal(guests[0].view.state.survivors.length, 6);
  assert.equal(guests[0].view.you, 'p2');
});
test('séptimo jugador y nombre ocupado rechazados', async () => {
  const { join } = await room(6);
  assert.match((await join('Zoe')).errors[0], /llena/);
  const r = await room(2);
  const twin = await r.join('J1');
  await new Promise(done => setTimeout(done, 30));
  assert.match(twin.errors[0], /nombre/);
});
test('acción del invitado: el anfitrión decide quién es', async () => {
  const { host, guests } = await room();
  // Se reparte hasta que empiece el anfitrión y siga el primer invitado.
  let order;
  for (let i = 0; i < 300; i++) {
    host.start(config); await tick();
    order = turnOrder(guests[0].view.state);
    if (order[0].ownerId === 'p1' && order[1].ownerId === 'p2') break;
  }
  const [mine, theirs] = order;
  guests[0].api.act({ type: 'noise', survivorId: theirs.id });
  assert.match(guests[0].errors.at(-1), /turno/);
  assert.ok(host.act({ type: 'pass', survivorId: mine.id }).ok);
  guests[0].api.act({ type: 'noise', survivorId: theirs.id });
  assert.equal(guests[0].view.state.survivors.find(s => s.id === theirs.id).actionsLeft, 2);
});
test('cada partida sortea el orden de jugadores y de personajes', async () => {
  const { host, guests } = await room();
  const players = new Set(), survivors = new Set();
  for (let i = 0; i < 40; i++) {
    host.start(config); await tick();
    const { state } = guests[0].view;
    players.add(state.players.map(p => p.id).join());
    survivors.add(state.survivors.map(s => s.id).join());
    assert.deepEqual(state.players.map(p => p.id).sort(), ['p1', 'p2', 'p3', 'p4']);
  }
  assert.ok(players.size > 3);
  assert.ok(survivors.size > 3);
});
test('reconexión con el mismo nombre recupera supervivientes', async () => {
  const { host, guests, join } = await room();
  host.start(config);
  guests[0].api.leave();
  const back = await join('J1');
  assert.equal(back.view.you, 'p2');
});
test('anfitrión reanudado conserva la decisión pendiente', async () => {
  const { host, storage } = await room();
  host.start(config);
  const saved = JSON.parse(storage.getItem(`um-${host.code}`));
  saved.state.pending = { kind: 'wounds', options: ['vera'], count: 1, ctx: {} };
  storage.setItem(`um-${host.code}`, JSON.stringify(saved));
  let view;
  resumeHost({ peerFactory: network(), storage, code: host.code, onState: v => { view = v; } });
  assert.equal(view.state.pending.kind, 'wounds');
  assert.equal(view.state.players.find(p => p.id === 'p2').connected, false);
});
test('mensaje mal formado se ignora', async () => {
  const { host, peerFactory } = await room();
  host.start(config);
  const conn = peerFactory().connect(`ultima-manzana-${host.code}`);
  await tick();
  assert.doesNotThrow(() => { conn.send(null); conn.send({ t: 'action' }); conn.send('x'); conn.send({ t: 'join', name: 5 }); });
});

test('los invitados no reciben la semilla ni el orden de las barajas, y aún pueden apuntar', async () => {
  const { host, guests } = await room();
  host.start(config);
  const { decks } = guests[0].view.state;
  assert.equal(decks.seed, 0);
  assert.deepEqual(decks.spawn, []);
  assert.deepEqual(decks.equipment, []);
});

test('cualquiera señala una zona y la ven todos, sin ráfagas', async () => {
  const peerFactory = network(), seen = [];
  const host = createHost({ peerFactory, storage: memory(), name: 'Ana', onState() {}, onMark: m => seen.push(['host', m]) });
  await tick();
  const guest = joinRoom({ peerFactory, code: host.code, name: 'Leo', onState() {}, onError() {}, onMark: m => seen.push(['guest', m]) });
  for (const name of ['B', 'C']) joinRoom({ peerFactory, code: host.code, name, onState() {}, onError() {} });
  for (let i = 0; i < 8; i++) await tick();
  assert.ok(host.start({ difficulty: 'easy', mission: 'salida', seed: 7 }).ok);
  for (let i = 0; i < 5; i++) await tick();
  guest.mark('1,1');
  guest.mark('2,2');
  for (let i = 0; i < 5; i++) await tick();
  assert.deepEqual(seen.map(([who, m]) => [who, m.zone, m.name]), [['guest', '1,1', 'Leo'], ['host', '1,1', 'Leo']]);
});
test('la campaña avanza de capítulo desde el anfitrión', async () => {
  const peerFactory = network();
  let view;
  const host = createHost({ peerFactory, storage: memory(), name: 'Ana', onState: v => { view = v; } });
  await tick();
  for (const name of ['B', 'C', 'D']) joinRoom({ peerFactory, code: host.code, name, onState() {}, onError() {} });
  for (let i = 0; i < 8; i++) await tick();
  assert.ok(host.start({ difficulty: 'easy', mission: 'aguantar', campaign: true }).ok);
  assert.equal(view.state.mission, 'salida');
  assert.equal(host.nextChapter().ok, false);
  view.state.result = 'won';
  assert.ok(host.nextChapter().ok);
  assert.equal(view.state.mission, 'evacuacion');
});
