import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateBoard, distance, neighbors } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { DIFFICULTY, MISSIONS } from '../js/engine/content.js';

for (const [difficulty, size] of [['easy', 36], ['medium', 54], ['hard', 81]]) {
  test(`mapa ${difficulty} válido en 100 semillas`, () => {
    for (let seed = 1; seed <= 100; seed++) {
      for (const mission of Object.keys(MISSIONS)) {
        const b = generateBoard(difficulty, mission, createRng({ seed }));
        const z = Object.values(b.zones);
        assert.equal(z.length, size);
        assert.equal(z.filter(x => x.spawn && !x.color).length, DIFFICULTY[difficulty].spawns);
        assert.ok(z.filter(x => x.spawn).every(x => x.kind === 'street'));
        assert.equal(z.filter(x => x.start).length, 1);
        assert.equal(z.filter(x => x.exit).length, 1);
        assert.equal(z.filter(x => x.objective === 'crate').length, MISSIONS[mission].crates || 2);
        assert.equal(z.filter(x => x.objective && x.objective !== 'crate').length, MISSIONS[mission].cards ? 2 : MISSIONS[mission].objective ? MISSIONS[mission].count : 0);
        const start = z.find(x => x.start).id;
        for (const t of z.filter(x => x.objective || x.exit || x.spawn))
          assert.ok(Number.isFinite(distance(b, start, t.id, { ignoreDoors: true })), `${seed} ${t.id}`);
      }
    }
  });
}
test('neighbors devuelve zona y arista', () => {
  const b = generateBoard('easy', 'salida', createRng({ seed: 3 }));
  const n = neighbors(b, '0,0');
  assert.ok(n.length > 0 && n.every(x => b.zones[x.id] && x.edge));
});

test('salas oscuras completas y abundantes', () => {
  for (const [difficulty, share] of [['easy', 0.3], ['medium', 0.45], ['hard', 0.4]]) {
    for (let seed = 1; seed <= 50; seed++) {
      const b = generateBoard(difficulty, 'salida', createRng({ seed }));
      const indoor = Object.values(b.zones).filter(z => z.kind === 'building');
      assert.ok(indoor.filter(z => z.dark).length >= Math.floor(indoor.length * share), `${difficulty} ${seed}`);
      for (const room of new Set(indoor.map(z => z.room)))
        assert.equal(new Set(indoor.filter(z => z.room === room).map(z => z.dark)).size, 1);
    }
  }
});

test('calles en cuadrícula, sin avenidas dobles', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    for (let seed = 1; seed <= 100; seed++) {
      const b = generateBoard(difficulty, 'salida', createRng({ seed }));
      const street = (x, y) => b.zones[`${x},${y}`]?.kind === 'street';
      for (const z of Object.values(b.zones))
        assert.ok(!(street(z.x, z.y) && street(z.x + 1, z.y) && street(z.x, z.y + 1) && street(z.x + 1, z.y + 1)), `${difficulty} ${seed} ${z.id}`);
    }
  }
});

test('todo edificio tiene al menos dos zonas oscuras', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    for (let seed = 1; seed <= 200; seed++) {
      const b = generateBoard(difficulty, 'salida', createRng({ seed }));
      const zones = Object.values(b.zones);
      for (const id of new Set(zones.map(z => z.building).filter(Boolean)))
        assert.ok(zones.filter(z => z.building === id && z.dark).length >= 2, `${difficulty} ${seed} ${id}`);
    }
  }
});
