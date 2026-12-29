import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { WEAPONS, ITEMS } from '../js/engine/content.js';
import { ICON_CELLS, ART } from '../js/ui/art.js';

test('armas, objetos, acciones y marcas tienen icono ilustrado', () => {
  for (const k of [...Object.keys(WEAPONS), ...Object.keys(ITEMS), 'generator', 'crate', 'move', 'door', 'search', 'noise', 'pass', 'shoot', 'hit', 'take', 'spawn', 'exit', 'start', 'heart', 'board', 'unboard', 'trade', 'part', 'civilian', 'nest', 'kills'])
    assert.ok(ICON_CELLS[k] || ART[k], k);
  for (const f of ['iconos.png', 'iconos2.png']) assert.ok(existsSync(new URL(`../img/${f}`, import.meta.url)), f);
});

test('cada arma y cada objeto tiene su propio dibujo ilustrado, sin repetir', () => {
  const cells = [...Object.keys(WEAPONS), ...Object.keys(ITEMS)].map(k => {
    assert.ok(ICON_CELLS[k], `sin dibujo propio: ${k}`);
    return ICON_CELLS[k].join();
  });
  assert.equal(new Set(cells).size, cells.length);
  for (const f of ['iconos3.png', 'iconos4.png']) assert.ok(existsSync(new URL(`../img/${f}`, import.meta.url)), f);
});
