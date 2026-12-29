import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { MISSIONS } from '../js/engine/content.js';

test('los zombis solo entran por el final de una calle', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    for (let seed = 1; seed <= 300; seed++) {
      for (const mission of ['salida', 'apagon']) {
        const b = generateBoard(difficulty, mission, createRng({ seed }));
        const street = (x, y) => b.zones[`${x},${y}`]?.kind === 'street';
        for (const z of Object.values(b.zones).filter(q => q.spawn)) {
          const end = (z.x === 0 && street(1, z.y)) || (z.x === b.cols - 1 && street(z.x - 1, z.y))
            || (z.y === 0 && street(z.x, 1)) || (z.y === b.rows - 1 && street(z.x, z.y - 1));
          assert.ok(end, `${difficulty} ${mission} ${seed} ${z.id}`);
        }
      }
    }
  }
});
test('una casa puede tener varias puertas, nunca en la misma zona', () => {
  let several = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const b = generateBoard('medium', 'salida', createRng({ seed }));
    const doors = new Map();
    for (const e of b.edges.filter(q => q.door)) {
      const inside = b.zones[e.a].building ? b.zones[e.a] : b.zones[e.b];
      doors.set(inside.building, [...(doors.get(inside.building) || []), inside.id]);
    }
    for (const id of new Set(Object.values(b.zones).map(z => z.building).filter(Boolean))) {
      const list = doors.get(id) || [];
      assert.ok(list.length >= 1 && list.length <= 3, `${seed} ${id} ${list.length}`);
      assert.equal(new Set(list).size, list.length);
      if (list.length > 1) several++;
    }
  }
  assert.ok(several > 50, String(several));
});
