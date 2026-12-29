import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, ITEMS, ABOMINATIONS } from '../js/engine/content.js';
import { STAT_HELP, weaponGroups, itemEntries, zombieEntries } from '../js/ui/guide.js';

test('la guía recoge todas las armas, cada una una sola vez', () => {
  const keys = weaponGroups().flatMap(g => g.weapons.map(w => w.key));
  assert.deepEqual([...keys].sort(), Object.keys(WEAPONS).sort());
});

test('la guía explica las cuatro cifras de una carta', () => {
  assert.deepEqual(STAT_HELP.map(s => s.name).slice(0, 4), ['Dados', 'Acierta', 'Daño', 'Alcance']);
});

test('la guía describe todos los objetos, también el ¡Aaahh!', () => {
  const items = itemEntries();
  assert.deepEqual(items.map(i => i.key).sort(), Object.keys(ITEMS).sort());
  assert.ok(items.every(i => i.name && i.text));
});

test('la guía cuenta los tres zombis corrientes y los cuatro colosos', () => {
  const zombies = zombieEntries();
  assert.equal(zombies.length, 3 + Object.keys(ABOMINATIONS).length);
  assert.equal(zombies.find(z => z.key === 'runner').actions, 2);
  assert.equal(zombies.find(z => z.key === 'brute').hp, 2);
});
