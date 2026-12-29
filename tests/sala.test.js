// Límites de la sala: quién puede entrar, mirar y opinar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith } from './helpers.js';
import { deciderId } from '../js/engine/game.js';
import { createHost, PREFIX } from '../js/net/host.js';
import { network, memory, tick } from './net-fake.js';

async function table(n = 4) {
  const peerFactory = network(), notes = [];
  const host = createHost({ peerFactory, storage: memory(), name: 'Ana', onState: v => { table.view = v; }, onMark: m => notes.push(m), probeMs: 10 });
  // Conexión en bruto, como la de un cliente modificado.
  const raw = async () => {
    const peer = peerFactory(), got = [];
    const conn = peer.connect(PREFIX + host.code);
    conn.on('data', m => got.push(m));
    await tick();
    return { conn, got, send: m => conn.send(m), last: () => got.filter(m => m.t === 'state').at(-1) };
  };
  const join = async name => { const c = await raw(); c.send({ t: 'join', name }); return c; };
  const guests = [];
  for (let i = 1; i < n; i++) guests.push(await join(`J${i}`));
  return { host, join, raw, guests, notes, view: () => table.view };
}
const config = { difficulty: 'easy', mission: 'salida', seed: 7 };

test('un espectador no puede volver a entrar por la misma conexión, y hay un máximo', async () => {
  const t = await table(6);
  t.host.start(config);
  const watcher = await t.join('Mirón');
  const before = watcher.got.length;
  watcher.send({ t: 'join', name: 'J1' });
  watcher.send({ t: 'join', name: 'Otro' });
  assert.equal(watcher.got.length, before);
  for (let i = 0; i < 5; i++) await t.join(`m${i}`);
  const extra = await t.join('Uno de más');
  assert.match(extra.got.at(-1).message, /llena/);
});
test('las sugerencias se limitan por jugador y solo de quien juega', async () => {
  const t = await table(4);
  t.host.start(config);
  t.view().state.pending = { kind: 'wounds', options: ['vera', 'bruno'], count: 1, ctx: {} };
  for (let i = 0; i < 5; i++) t.guests[0].send({ t: 'suggest', option: i % 2 ? 'vera' : 'bruno' });
  assert.equal(t.notes.length, 1);
  const late = await t.join('Tarde');
  late.send({ t: 'suggest', option: 'vera' });
  assert.equal(t.notes.length, 1);
});
test('quien llega tarde no juega hasta que el anfitrión le pasa un superviviente', async () => {
  const t = await table(4);
  t.host.start(config);
  const late = await t.join('Tarde');
  assert.equal(late.last().you, 'p5');
  assert.equal(t.view().state.players.length, 4);
  assert.ok(t.host.reassign('vera', 'p5').ok);
  assert.equal(t.view().state.players.length, 5);
  assert.equal(t.view().state.survivors.find(s => s.id === 'vera').ownerId, 'p5');
});
test('las decisiones de grupo no recaen en quien no lleva a nadie', () => {
  const s = stateWith({ nPlayers: 4 });
  for (const v of s.survivors) if (v.ownerId === 'p1') v.ownerId = 'p2';
  assert.equal(deciderId(s), 'p2');
});
