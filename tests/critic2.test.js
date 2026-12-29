import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, players, card, fixedRng } from './helpers.js';
import { applyAction, checkResult } from '../js/engine/game.js';
import { nextChapter } from '../js/engine/campaign.js';
import { createState } from '../js/engine/state.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { WEAPONS, MISSIONS, EQUIPMENT, THRESHOLDS } from '../js/engine/content.js';
import { decorate } from '../js/ui/scenery.js';

const vera = s => s.survivors[0];
const make = (mission, difficulty, seed, extra = {}) => createState({ difficulty, mission, players: players(4), seed,
  board: generateBoard(difficulty, mission, createRng({ seed })), ...extra });

test('el arma de la campaña va a la mochila y no quita la inicial', () => {
  const first = make('salida', 'easy', 2, { campaign: { chapter: 0 } });
  const before = make('salida', 'easy', 2).survivors.length;
  first.survivors.forEach((s, i) => { s.hands = [card('rifle', `r${i}`)]; });
  first.result = 'won';
  const second = nextChapter(first, 9);
  assert.equal(before, 6);
  assert.ok(second.survivors.every(s => s.backpack.some(c => c.key === 'rifle')));
  assert.ok(second.survivors.some(s => WEAPONS[s.hands[0].key].opens), 'alguien abre puertas');
});
test('la campaña no pasa de dificultad media', () => {
  const s = make('evacuacion', 'medium', 3, { campaign: { chapter: 1 } });
  s.result = 'won';
  assert.equal(nextChapter(s, 4).difficulty, 'medium');
});
test('las misiones de dos fases piden dos objetivos y Aguantar acaba en naranja', () => {
  assert.equal(MISSIONS.evacuacion.count, 2);
  assert.equal(MISSIONS.fumigacion.count, 2);
  const s = stateWith({ map: '....', mission: 'aguantar' });
  vera(s).xp = THRESHOLDS.orange;
  assert.equal(checkResult(s), 'won');
});
test('ningún edificio pasa de cuatro zonas oscuras y la calle queda limpia', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    for (let seed = 1; seed <= 100; seed++) {
      const b = generateBoard(difficulty, 'salida', createRng({ seed })), zones = Object.values(b.zones);
      for (const id of new Set(zones.map(z => z.building).filter(Boolean)))
        assert.ok(zones.filter(z => z.building === id && z.dark).length <= 4, `${difficulty} ${seed} ${id}`);
      const deco = decorate(b);
      assert.ok(zones.filter(z => z.kind === 'street').every(z => !deco.get(z.id).key));
    }
  }
});
test('en fácil no toca abatir un coloso como objetivo secundario', () => {
  for (let seed = 1; seed <= 60; seed++) assert.notEqual(make('salida', 'easy', seed).side.key, 'coloso');
});
