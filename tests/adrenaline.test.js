import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, card, fixedRng } from './helpers.js';
import { applyAction } from '../js/engine/game.js';
import { skillTrack } from '../js/ui/panel.js';

const vera = s => s.survivors[0];
const use = s => applyAction(s, 'p1', { type: 'use', survivorId: 'vera', slot: 0 }, fixedRng([]));

test('usar un objeto gasta una acción', () => {
  for (const key of ['food']) {
    const s = stateWith({ map: '....', mission: 'aguantar' });
    vera(s).hands = [card(key)];
    vera(s).wounds = 1;
    assert.ok(use(s).ok, key);
    assert.equal(vera(s).actionsLeft, 2, key);
  }
});
test('la ficha enseña todas las habilidades por nivel de adrenalina', () => {
  const s = stateWith({ map: '....' });
  const track = skillTrack(vera(s));
  assert.deepEqual(track.map(l => [l.level, l.points, l.skills.length]), [['blue', 0, 1], ['yellow', 7, 1], ['orange', 19, 2], ['red', 43, 3]]);
  assert.deepEqual(track.map(l => l.skills.map(k => k.owned)), [[true], [false], [false, false], [false, false, false]]);
  vera(s).skills.push('action');
  assert.equal(skillTrack(vera(s))[1].skills[0].owned, true);
});
