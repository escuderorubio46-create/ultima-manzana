import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../js/engine/state.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { gainXp } from '../js/engine/survivor.js';
import { news } from '../js/ui/fx.js';

test('al subir de nivel queda en el registro y se avisa en pantalla', () => {
  const state = createState({ mission: 'salida', difficulty: 'easy', players: [{ id: 'a', name: 'Ana' }], seed: 1,
    board: generateBoard('easy', 'salida', createRng({ seed: 1 })) });
  const id = state.survivors[0].id;
  gainXp(state, id, 6);
  const before = structuredClone(state);
  assert.deepEqual(news(before, state, 'a').levels, []);
  gainXp(state, id, 1);
  assert.match(state.log.at(-1).text, /llega a 7 puntos: gana 1 acción/);
  assert.match(news(before, state, 'a').levels[0], /\+1 acción/);
  const mid = structuredClone(state);
  gainXp(state, id, 12);
  assert.match(state.log.at(-1).text, /llega a 19 puntos: elige habilidad naranja/);
  assert.equal(news(mid, state, 'a').levels.length, 1);
});
