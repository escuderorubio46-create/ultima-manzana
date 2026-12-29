import test from 'node:test';
import assert from 'node:assert/strict';
import { swapIn, toReorganize, saveLabel } from '../js/ui/plan.js';

const card = id => ({ id, key: 'axe' });
const me = extra => ({ skills: [], hands: [card('a'), card('b')], backpack: [card('c')], found: [], actionsLeft: 3, freeReorg: false, ...extra });

test('equipar con las manos llenas cambia las dos cartas de sitio', () => {
  const s = me();
  assert.deepEqual(toReorganize(s, swapIn(s, {}, 'c', 'a')), { hands: ['b', 'c'], backpack: ['a'] });
});

test('al equipar una carta recién hallada, la que sale va a la mochila', () => {
  const s = me({ found: [card('n')] });
  assert.deepEqual(toReorganize(s, swapIn(s, {}, 'n', 'b')), { hands: ['a', 'n'], backpack: ['b', 'c'] });
});

test('si la mochila está llena, la que sale por una hallada se tira', () => {
  const s = me({ backpack: [card('c'), card('d'), card('e')], found: [card('n')] });
  assert.deepEqual(toReorganize(s, swapIn(s, {}, 'n', 'b')), { hands: ['a', 'n'], backpack: ['c', 'd', 'e'] });
});

test('el botón dice que equipa y lo que cuesta', () => {
  const s = me();
  assert.equal(saveLabel(s, swapIn(s, {}, 'c', 'a')), 'Equipar (1 acción)');
  assert.equal(saveLabel({ ...s, freeReorg: true }, swapIn(s, {}, 'c', 'a')), 'Equipar (gratis)');
  assert.equal(saveLabel(s, { c: 'drop' }), 'Tirar (gratis)');
  assert.equal(saveLabel(s, { a: 'backpack' }), 'Guardar cambios (1 acción)');
  assert.equal(saveLabel({ ...s, actionsLeft: 0 }, swapIn(s, {}, 'c', 'a')), null);
});
