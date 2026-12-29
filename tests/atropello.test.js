import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../js/engine/state.js';
import { generateBoard, neighbors } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { applyAction } from '../js/engine/game.js';
import { legalTargets } from '../js/ui/targets.js';

test('el atropello cuenta por zonas y sale de donde estaba el coche', () => {
  const state = createState({ mission: 'salida', difficulty: 'hard', players: [{ id: 'a', name: 'Ana' }], seed: 1,
    board: generateBoard('hard', 'salida', createRng({ seed: 1 })) });
  state.turn = state.first = 0;
  const car = state.cars[0], start = car.zone, driver = state.survivors[0];
  driver.zone = start;
  car.riders = [driver.id];
  const targets = legalTargets(state, 'a', driver.id, 'drive');
  const path = targets.paths[targets.zones.find(z => targets.paths[z].length === 2)];
  state.survivors.slice(1).forEach(s => { s.zone = neighbors(state.board, start).find(n => !path.includes(n.id))?.id ?? start; });
  state.zombies = [{ id: 'z1', type: 'walker', zone: path[0] }, { id: 'z2', type: 'walker', zone: path[1] }];
  const rolls = [6, 6, 6, 1, 1, 1];
  const result = applyAction(state, 'a', { type: 'drive', survivorId: driver.id, path }, { d6: () => rolls.shift() ?? 1, int: () => 0, shuffle: a => a });
  assert.ok(result.ok, result.error);
  const roll = state.lastRoll;
  assert.equal(roll.from, start);
  assert.deepEqual(roll.zones.map(z => [z.zone, z.rolls, z.killed.length]), [[path[0], [6, 6, 6], 1], [path[1], [1, 1, 1], 0]]);
  assert.match(state.log.map(e => e.text).join('\n'), /en [A-Z]\d+: tira \[6, 6, 6\].*en [A-Z]\d+: tira \[1, 1, 1\]/);
});
