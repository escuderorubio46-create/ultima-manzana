import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ZOMBIES, ABOMINATIONS } from '../js/engine/content.js';
import { SPRITE_CELLS } from '../js/ui/art.js';
import { spots } from '../js/ui/scenery.js';

test('cada zombi y cada coche tiene miniatura propia', () => {
  for (const k of [...Object.keys(ZOMBIES), ...Object.keys(ABOMINATIONS), 'police', 'muscle']) assert.ok(SPRITE_CELLS[k], k);
  assert.ok(existsSync(new URL('../img/fichas.png', import.meta.url)));
});
test('hay un hueco por zombi, dentro del área y sin solaparse', () => {
  for (const [w, h] of [[86, 74], [86, 34]]) {
    for (let n = 1; n <= 30; n++) {
      const list = spots(n, w, h);
      assert.equal(list.length, n);
      for (const a of list) assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.size <= w + 0.01 && a.y + a.size <= h + 0.01 && a.size <= 34, `${n} en ${w}x${h}`);
      for (const [i, a] of list.entries()) for (const b of list.slice(i + 1))
        assert.ok(Math.abs(a.x - b.x) >= a.size - 0.01 || Math.abs(a.y - b.y) >= a.size - 0.01, `solape con ${n}`);
    }
  }
});
