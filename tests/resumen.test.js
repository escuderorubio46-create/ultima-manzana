import { test } from 'node:test';
import assert from 'node:assert/strict';
import { survivorStats } from '../js/ui/recap.js';

test('el resumen ordena a los supervivientes por bajas y puntos', () => {
  const state = { survivors: [{ id: 'vera', ownerId: 'a', xp: 3, wounds: 0 }, { id: 'omar', ownerId: 'b', xp: 9, wounds: 2 }, { id: 'sara', ownerId: 'a', xp: 5, wounds: 0 }],
    players: [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Beto' }],
    stats: { vera: { kills: 4 }, omar: { kills: 4, friendly: 1, boxes: 2 } } };
  assert.deepEqual(survivorStats(state).map(r => [r.id, r.player, r.kills, r.xp, r.wounds, r.friendly, r.boxes]),
    [['omar', 'Beto', 4, 9, 2, 1, 2], ['vera', 'Ana', 4, 3, 0, 0, 0], ['sara', 'Ana', 0, 5, 0, 0, 0]]);
});
