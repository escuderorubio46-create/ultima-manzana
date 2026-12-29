import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, fixedRng } from './helpers.js';
import { turnOrder, nextUp } from '../js/engine/order.js';
import { applyAction } from '../js/engine/game.js';

const rng = fixedRng();
const pass = (s, player, id) => applyAction(s, player, { type: 'pass', survivorId: id }, rng);

test('con dos jugadores se alterna un personaje de cada uno, empezando por el primero', () => {
  const s = stateWith({ nPlayers: 2 });
  s.survivors.forEach((v, i) => { v.ownerId = i < 3 ? 'p1' : 'p2'; });
  const ids = s.survivors.map(v => v.id);
  assert.deepEqual(turnOrder(s).map(v => v.id), [ids[0], ids[3], ids[1], ids[4], ids[2], ids[5]]);
  s.first = 1;
  assert.deepEqual(turnOrder(s).map(v => v.id), [ids[3], ids[0], ids[4], ids[1], ids[5], ids[2]]);
});

test('solo puede actuar el que toca, y el turno salta al otro jugador', () => {
  const s = stateWith({ nPlayers: 2, map: '....\n....' });
  const [a, b, c] = turnOrder(s);
  assert.equal(pass(s, 'p1', c.id).ok, false);
  assert.match(pass(s, 'p1', c.id).error, /Ahora le toca/);
  assert.ok(pass(s, 'p1', a.id).ok);
  assert.equal(s.players[s.turn].id, 'p2');
  assert.equal(nextUp(s).id, b.id);
  assert.ok(pass(s, 'p2', b.id).ok);
  assert.equal(nextUp(s).id, c.id);
  assert.equal(s.players[s.turn].id, 'p1');
});

test('en solitario se elige el orden libremente', () => {
  const s = stateWith({ nPlayers: 1 });
  assert.ok(pass(s, 'p1', s.survivors[4].id).ok);
});
