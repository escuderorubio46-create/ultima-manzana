import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, card, fixedRng } from './helpers.js';
import { applyAction, reassign } from '../js/engine/game.js';
import { ranged } from '../js/engine/combat.js';
import { reorganize } from '../js/engine/survivor.js';
import { generateBoard, distance } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { createHost } from '../js/net/host.js';
import { joinRoom } from '../js/net/guest.js';

const get = (s, id) => s.survivors.find(v => v.id === id);
// Los jugadores se alternan: se pasa por orden hasta que los dos del primero han actuado.
const passP1 = s => {
  while (['vera', 'lola'].some(id => !get(s, id).done)) {
    const v = nextUp(s);
    assert.ok(applyAction(s, v.ownerId, { type: 'pass', survivorId: v.id }, fixedRng()).ok);
  }
};
import { nextUp } from '../js/engine/order.js';
test('reasignar todos los supervivientes del turno no congela', () => {
  const s = stateWith({ map: '....', nPlayers: 4 });
  passP1(s);
  reassign(s, 'bruno', 'p1', fixedRng()); reassign(s, 'iker', 'p1', fixedRng());
  const who = s.players[s.turn].id;
  const v = nextUp(s);
  assert.equal(v.ownerId, who);
  assert.ok(applyAction(s, who, { type: 'noise', survivorId: v.id }, fixedRng()).ok);
});
test('reasignar el superviviente activo pasa el turno al nuevo dueño', () => {
  const s = stateWith({ map: '....' });
  applyAction(s, 'p1', { type: 'noise', survivorId: 'vera' }, fixedRng());
  reassign(s, 'vera', 'p3', fixedRng());
  assert.equal(s.players[s.turn].id, 'p3');
  assert.ok(applyAction(s, 'p3', { type: 'noise', survivorId: 'vera' }, fixedRng()).ok);
});
test('ni el equipo inicial ni las armas especiales vuelven al mazo', () => {
  const s = stateWith();
  const v = get(s, 'vera');
  v.hands.push(card('mazo', 'c900'));
  assert.ok(reorganize(s, 'vera', { hands: [], backpack: [] }).ok);
  assert.deepEqual(s.decks.equipmentDiscard, []);
});
test('un acierto que no basta se queda en el robusto', () => {
  const s = stateWith({ map: '..' });
  get(s, 'bruno').hands = [card('pistol', 'a'), card('pistol', 'b')];
  zombie(s, 'brute', '1,0'); zombie(s, 'walker', '1,0');
  ranged(s, 'bruno', 0, '1,0', fixedRng([6, 6]));
  assert.equal(s.zombies.length, 2);
});
test('la salida nunca queda pegada a una aparición', () => {
  for (let seed = 1; seed <= 300; seed++) {
    for (const d of ['easy', 'medium', 'hard']) {
      const b = generateBoard(d, 'salida', createRng({ seed }));
      const z = Object.values(b.zones), exit = z.find(x => x.exit).id;
      for (const sp of z.filter(x => x.spawn)) assert.ok(distance(b, exit, sp.id, { ignoreDoors: true }) >= 3, `${d} ${seed}`);
    }
  }
});

function network() {
  const peers = new Map(), made = [];
  const emitter = () => { const h = {}; return { on: (e, f) => { h[e] = f; }, emit: (e, x) => h[e]?.(x) }; };
  const factory = id => {
    const peer = emitter();
    peer.connect = to => {
      const a = emitter(), b = emitter();
      for (const [from, dest] of [[a, b], [b, a]]) {
        from.send = d => { if (!from.dead) dest.emit('data', structuredClone(d)); };
        from.close = () => { from.emit('close'); dest.emit('close'); };
      }
      peer.link = a;
      queueMicrotask(() => { peers.get(to).emit('connection', b); a.emit('open'); });
      return a;
    };
    peer.destroy = () => {};
    peer.reconnect = () => { peer.reconnected = true; };
    if (id) peers.set(id, peer);
    made.push(peer);
    queueMicrotask(() => peer.emit('open'));
    return peer;
  };
  return { factory, made };
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const join = (factory, code, name, extra = {}) => {
  const g = { errors: [] };
  g.api = joinRoom({ peerFactory: factory, code, name, onState: v => { g.view = v; }, onError: m => g.errors.push(m), ...extra });
  return g;
};
const memory = () => ({ getItem: () => null, setItem() {} });

test('conexión muerta: el mismo nombre puede volver; conexión viva: no', async () => {
  const { factory, made } = network();
  const host = createHost({ peerFactory: factory, storage: memory(), name: 'Ana', onState() {}, probeMs: 20 });
  join(factory, host.code, 'Leo'); await wait(5);
  const intruder = join(factory, host.code, 'Leo'); await wait(50);
  assert.match(intruder.errors[0], /nombre/);
  made[1].link.dead = true;
  const back = join(factory, host.code, 'Leo'); await wait(50);
  assert.equal(back.view?.you, 'p2');
});
test('si falla el guardado, los invitados siguen recibiendo el estado', async () => {
  const { factory } = network();
  const errors = [];
  const storage = { getItem: () => null, setItem() { throw new Error('lleno'); } };
  const host = createHost({ peerFactory: factory, storage, name: 'Ana', onState() {}, onError: m => errors.push(m) });
  const g = join(factory, host.code, 'Leo'); await wait(5);
  assert.equal(g.view.you, 'p2');
  assert.match(errors[0], /guardar/);
});
test('el invitado recibe aviso si la conexión no llega', async () => {
  const silent = () => ({ on: (e, f) => { if (e === 'open') queueMicrotask(f); }, connect: () => ({ on() {}, close() {} }), destroy() {} });
  const g = join(silent, 'ABCDE', 'Leo', { timeoutMs: 10 });
  await wait(30);
  assert.match(g.errors[0], /conex/i);
});
test('el anfitrión se reconecta al servidor de señalización', () => {
  const { factory, made } = network();
  createHost({ peerFactory: factory, storage: memory(), name: 'Ana', onState() {} });
  made[0].emit('disconnected');
  assert.ok(made[0].reconnected);
});

test('dos "join" en la misma conexión ocupan un solo sitio; dos aspirantes no comparten asiento', async () => {
  const { factory, made } = network();
  const host = createHost({ peerFactory: factory, storage: memory(), name: 'Ana', onState() {}, probeMs: 20 });
  join(factory, host.code, 'Leo'); await wait(5);
  made[1].link.dead = true;
  const a = join(factory, host.code, 'Leo'), b = join(factory, host.code, 'Leo');
  await wait(5);
  made[2].link.send({ t: 'join', name: 'Otro' });
  await wait(60);
  assert.equal([a, b].filter(g => g.view).length, 1);
  assert.equal(a.view?.players.length ?? b.view.players.length, 2);
});
test('quien se va durante la comprobación no ocupa el sitio', async () => {
  const { factory, made } = network();
  let last;
  const host = createHost({ peerFactory: factory, storage: memory(), name: 'Ana', onState: v => { last = v; }, probeMs: 20 });
  join(factory, host.code, 'Leo'); await wait(5);
  made[1].link.dead = true;
  const a = join(factory, host.code, 'Leo'); await wait(5);
  a.api.leave(); await wait(50);
  const c = join(factory, host.code, 'Leo'); await wait(50);
  assert.equal(c.view?.you, 'p2');
  assert.equal(last.players.length, 2);
});
