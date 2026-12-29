// Como en el original: cajas objetivo y cajas de armas marcadas en el mapa; la comida sale al buscar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, card, fixedRng } from './helpers.js';
import { applyAction, checkResult } from '../js/engine/game.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { MISSIONS, EQUIPMENT } from '../js/engine/content.js';

const vera = s => s.survivors[0];
const act = (s, a) => applyAction(s, 'p1', { survivorId: 'vera', ...a }, fixedRng([]));

test('cajas objetivo y cajas de armas están marcadas en todas las misiones', () => {
  for (const [id, m] of Object.entries(MISSIONS)) {
    for (let seed = 1; seed <= 40; seed++) {
      const z = Object.values(generateBoard('medium', id, createRng({ seed })).zones);
      assert.equal(z.filter(x => x.objective === 'crate').length, m.crates || 2, `${id} ${seed}`);
      const boxes = z.filter(x => x.objective && x.objective !== 'crate');
      assert.equal(boxes.length, m.cards ? 2 : m.objective ? m.count : 0, `${id} ${seed}`);
      if (boxes.length) assert.deepEqual(boxes.map(x => x.color).filter(Boolean).sort(), ['blue', 'green']);
    }
  }
});
test('la comida sale del mazo, y comerla da puntos', () => {
  assert.ok(EQUIPMENT.food >= 6);
  const s = stateWith({ map: 'aa', mission: 'aguantar' });
  vera(s).hands = [card('food')];
  assert.ok(act(s, { type: 'use', slot: 0 }).ok);
  assert.equal(vera(s).xp, 2);
  assert.equal(vera(s).hands.length, 0);
});
test('en Salida cuentan las comidas que lleve el grupo', () => {
  const s = stateWith({ map: 'aa', mission: 'salida' });
  s.board.zones[vera(s).zone].exit = true;
  s.survivors[0].backpack = [card('food', 'a'), card('food', 'b')];
  assert.equal(checkResult(s), null);
  assert.equal(s.collected, 2);
  s.survivors[1].hands = [card('food', 'c')];
  assert.equal(checkResult(s), 'won');
});
test('la caja objetivo de Salida da puntos pero no cuenta como comida', () => {
  const s = stateWith({ map: 'aa', mission: 'salida' });
  Object.assign(s.board.zones['0,0'], { objective: 'objective', color: 'blue' });
  assert.ok(act(s, { type: 'objective' }).ok);
  assert.equal(vera(s).xp, 5);
  assert.equal(s.collected, 0);
  assert.deepEqual(s.activeColors, ['blue']);
});
