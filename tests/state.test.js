import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith } from './helpers.js';
import { createRng } from '../js/engine/rng.js';

const owned = s => s.players.map(p => s.survivors.filter(v => v.ownerId === p.id).length);

test('reparte siempre 6 supervivientes', () => {
  assert.deepEqual(owned(stateWith({ nPlayers: 4 })), [2, 2, 1, 1]);
  assert.deepEqual(owned(stateWith({ nPlayers: 5 })), [2, 1, 1, 1, 1]);
  assert.deepEqual(owned(stateWith({ nPlayers: 6 })), [1, 1, 1, 1, 1, 1]);
});
test('estado inicial de cada superviviente', () => {
  for (const v of stateWith().survivors) {
    assert.equal(v.hands.length + v.backpack.length, 1);
    assert.equal(v.wounds, 0);
    assert.equal(v.actionsLeft, 3);
    assert.equal(v.zone, '0,0');
  }
});
test('menos de 4 o más de 6 jugadores falla', () => {
  assert.throws(() => stateWith({ nPlayers: 3 }));
  assert.throws(() => stateWith({ nPlayers: 7 }));
});
test('rng reproducible y reanudable', () => {
  const a = { seed: 5 }, r = createRng(a);
  r.d6();
  const b = { ...a };
  assert.equal(r.d6(), createRng(b).d6());
});
