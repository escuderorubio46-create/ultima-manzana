import test from 'node:test';
import assert from 'node:assert/strict';
import { togglePick, trimPicks, fillPicks, canPick } from '../js/engine/picks.js';
import { createHost } from '../js/net/host.js';
import { joinRoom } from '../js/net/guest.js';
import { nextChapter } from '../js/engine/campaign.js';
import { network, memory, tick } from './net-fake.js';

const all = ['vera', 'bruno', 'nadia', 'teo', 'lola', 'iker', 'sara', 'omar'];
const pickAll = (ids, players, player) => ids.reduce((p, id) => togglePick(p, players, player, id), {});

test('con cuatro jugadores, dos llevan dos personajes y dos llevan uno', () => {
  const players = ['p1', 'p2', 'p3', 'p4'];
  let picks = pickAll(all.slice(0, 3), players, 'p1');
  assert.deepEqual(Object.keys(picks), ['vera', 'bruno']);
  for (const id of ['nadia', 'teo']) picks = togglePick(picks, players, 'p2', id);
  picks = togglePick(picks, players, 'p3', 'lola');
  picks = togglePick(picks, players, 'p3', 'sara');
  assert.equal(picks.sara, undefined);
  assert.equal(canPick(picks, players, 'p4'), true);
});

test('nadie quita el personaje de otro, y el suyo lo puede soltar', () => {
  const players = ['p1', 'p2'];
  let picks = togglePick({}, players, 'p1', 'vera');
  picks = togglePick(picks, players, 'p2', 'vera');
  assert.equal(picks.vera, 'p1');
  assert.deepEqual(togglePick(picks, players, 'p1', 'vera'), {});
  assert.deepEqual(togglePick(picks, players, 'p1', 'nadie'), picks);
});

test('al entrar gente o irse alguien se sueltan los que sobran', () => {
  const picks = pickAll(all.slice(0, 6), ['p1'], 'p1');
  assert.deepEqual(Object.keys(trimPicks(picks, ['p1', 'p2'])), ['vera', 'bruno', 'nadia']);
  assert.deepEqual(trimPicks(picks, ['p2']), {});
});

test('repartir al azar completa los seis sin pasarse de cupo', () => {
  const players = ['p1', 'p2', 'p3', 'p4'];
  const picks = fillPicks(togglePick({}, players, 'p4', 'omar'), players, all);
  assert.equal(Object.keys(picks).length, 6);
  assert.equal(picks.omar, 'p4');
  assert.deepEqual(players.map(p => Object.values(picks).filter(x => x === p).length).sort(), [1, 1, 2, 2]);
});

test('cada jugador elige en la sala y en la partida controla solo los suyos', async () => {
  const peerFactory = network();
  let view, guestView;
  const host = createHost({ peerFactory, storage: memory(), name: 'Ana', onState: v => { view = v; } });
  const guest = joinRoom({ peerFactory, code: host.code, name: 'Beto', onState: v => { guestView = v; }, onError() {} });
  await tick();
  for (const id of ['vera', 'bruno', 'nadia']) host.pick(id);
  guest.pick('vera');
  for (const id of ['sara', 'omar', 'pilar']) guest.pick(id);
  await tick();
  assert.deepEqual(guestView.picks, view.picks);
  assert.ok(host.start({ difficulty: 'easy', mission: 'salida', seed: 3 }).ok);
  const owned = who => view.state.survivors.filter(s => s.ownerId === who).map(s => s.id).sort();
  assert.deepEqual(owned('p1'), ['bruno', 'nadia', 'vera']);
  assert.deepEqual(owned('p2'), ['omar', 'pilar', 'sara']);
  // La campaña conserva el reparto en el capítulo siguiente.
  const next = nextChapter({ ...view.state, result: 'won', campaign: { chapter: 0 } }, 9);
  assert.deepEqual(next.survivors.map(s => [s.id, s.ownerId]), view.state.survivors.map(s => [s.id, s.ownerId]));
});

test('no se empieza con el equipo a medias', async () => {
  const host = createHost({ peerFactory: network(), storage: memory(), name: 'Ana', onState() {} });
  await tick();
  host.pick('vera');
  assert.equal(host.start({ difficulty: 'easy', mission: 'salida' }).ok, false);
  host.fill();
  assert.ok(host.start({ difficulty: 'easy', mission: 'salida' }).ok);
});

test('quien recarga la página en la sala recupera sus personajes', async () => {
  const peerFactory = network();
  let view, conn;
  const spy = id => { const p = peerFactory(id); const connect = p.connect.bind(p); p.connect = (...a) => (conn = connect(...a)); return p; };
  const host = createHost({ peerFactory, storage: memory(), name: 'Ana', onState: v => { view = v; } });
  const guest = joinRoom({ peerFactory: spy, code: host.code, name: 'Beto', onState() {}, onError() {} });
  await tick();
  guest.pick('sara');
  await tick();
  conn.close();
  await tick();
  assert.deepEqual(view.picks, {});
  joinRoom({ peerFactory, code: host.code, name: 'Beto', onState() {}, onError() {} });
  await tick();
  assert.deepEqual(view.picks, { sara: 'p2' });
});

test('un nombre como «constructor» entra en la sala sin romper nada', async () => {
  const peerFactory = network();
  let view, conn;
  const spy = id => { const p = peerFactory(id); const connect = p.connect.bind(p); p.connect = (...a) => (conn = connect(...a)); return p; };
  const host = createHost({ peerFactory, storage: memory(), name: 'Ana', onState: v => { view = v; } });
  joinRoom({ peerFactory: spy, code: host.code, name: 'Beto', onState() {}, onError() {} });
  await tick();
  conn.close();
  await tick();
  joinRoom({ peerFactory, code: host.code, name: 'constructor', onState() {}, onError() {} });
  await tick();
  assert.deepEqual(view.players.map(p => p.name), ['Ana', 'constructor']);
  assert.deepEqual(view.picks, {});
});
