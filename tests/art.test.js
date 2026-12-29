import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ART, ICON_CELLS } from '../js/ui/art.js';
import { SURVIVORS, ZOMBIES, WEAPONS, ITEMS } from '../js/engine/content.js';

test('hay dibujo para cada personaje, zombi, carta, objetivo y acción', () => {
  const keys = [...SURVIVORS.map(s => s.id), ...Object.keys(ZOMBIES), ...Object.keys(WEAPONS), ...Object.keys(ITEMS),
    'generator', 'crate', 'move', 'door', 'search', 'noise', 'pass', 'shoot', 'hit', 'take', 'spawn', 'exit', 'start', 'heart'];
  for (const k of keys) assert.ok(ICON_CELLS[k] || ART[k]?.length, `falta el dibujo ${k}`);
});

import { decorate, crossings, DECOR } from '../js/ui/scenery.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';

test('decorado con sentido', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const board = generateBoard('hard', 'salida', createRng({ seed }));
    const deco = decorate(board);
    assert.deepEqual([...deco], [...decorate(board)]);
    const all = [...deco.values()], count = key => all.filter(d => d.key === key).length;
    assert.ok(all.every(d => !d.key || DECOR[d.key]));
    assert.equal(count('policeCar') + count('redCar') + count('blueCar'), 0, 'los únicos coches son los de juego');
    for (const [id, d] of deco) {
      const z = board.zones[id];
      const road = (dx, dy) => board.zones[`${z.x + dx},${z.y + dy}`]?.kind === 'street';
      const across = road(-1, 0) || road(1, 0), along = road(0, -1) || road(0, 1);
      if (/Car$/.test(d.key)) assert.ok(across !== along && d.vertical === along, 'coche en tramo recto y alineado');
    }
    const street = (x, y) => board.zones[`${x},${y}`]?.kind === 'street';
    const junction = (x, y) => (street(x - 1, y) || street(x + 1, y)) && (street(x, y - 1) || street(x, y + 1));
    const zebras = crossings(board);
    assert.ok(zebras.length > 0);
    for (const c of zebras) {
      const other = c.vertical ? [c.x, c.y + 1] : [c.x + 1, c.y];
      assert.ok(street(c.x, c.y) && street(...other), 'cebra entre dos zonas de calle');
      assert.ok(junction(c.x, c.y) || junction(...other), 'cebra junto a un cruce');
    }
    for (const room of new Set(Object.values(board.zones).map(z => z.room).filter(Boolean))) {
      const keys = Object.values(board.zones).filter(z => z.room === room).map(z => deco.get(z.id).key).filter(Boolean);
      assert.ok(keys.filter(k => ['bed', 'bath', 'kitchen', 'sofa'].includes(k)).length <= 1, 'un mueble principal por sala: ' + keys);
    }
  }
});

import { PHOTOS } from '../js/ui/art.js';
import { existsSync } from 'node:fs';
import { ABOMINATIONS } from '../js/engine/content.js';

test('cada superviviente y tipo de zombi tiene retrato, y el fichero existe', () => {
  for (const k of [...SURVIVORS.map(s => s.id), ...Object.keys(ZOMBIES), ...Object.keys(ABOMINATIONS)]) {
    const [file, col, row, cols, rows] = PHOTOS[k];
    assert.ok(col < cols && row < rows, k);
    assert.ok(existsSync(new URL(`../img/${file}.jpg`, import.meta.url)), file);
  }
});

import { FLOOR_CELLS } from '../js/ui/art.js';

test('cada tipo de sala y la calle tienen textura de suelo', () => {
  for (const kind of ['sofa', 'kitchen', 'bath', 'bed', 'boxes', 'street']) assert.ok(FLOOR_CELLS[kind], kind);
  assert.ok(existsSync(new URL('../img/suelos.jpg', import.meta.url)));
  const deco = decorate(generateBoard('hard', 'salida', createRng({ seed: 3 })));
  for (const d of deco.values()) if (d.floor) assert.ok(FLOOR_CELLS[d.kind], d.kind);
});
