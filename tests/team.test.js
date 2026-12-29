import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SURVIVORS, SKILLS } from '../js/engine/content.js';
import { createState } from '../js/engine/state.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { decorate, PIECES } from '../js/ui/scenery.js';
import { PIECE_CELLS } from '../js/ui/art.js';
import { existsSync } from 'node:fs';
import { players } from './helpers.js';

const board = () => generateBoard('hard', 'salida', createRng({ seed: 5 }));
const base = team => createState({ difficulty: 'easy', mission: 'salida', players: players(4), seed: 1, board: board(), team });

test('hay doce supervivientes con habilidades válidas', () => {
  assert.equal(SURVIVORS.length, 12);
  for (const s of SURVIVORS) for (const k of [s.skill, ...s.orange, ...s.red]) assert.ok(SKILLS[k], `${s.id} ${k}`);
});
test('el equipo son seis: los elegidos, o los primeros si no se elige', () => {
  assert.deepEqual(base().survivors.map(s => s.id), SURVIVORS.slice(0, 6).map(s => s.id));
  const team = SURVIVORS.slice(6).map(s => s.id);
  assert.deepEqual(base(team).survivors.map(s => s.id), team);
  assert.throws(() => base(['vera', 'vera', 'teo', 'lola', 'iker', 'bruno']));
  assert.throws(() => base(['vera', 'teo']));
  assert.throws(() => base(['vera', 'bruno', 'nadia', 'teo', 'lola', 'nadie']));
});
test('cada edificio se amuebla como una casa: sin baños ni cocinas repetidos y los muebles contra la pared', () => {
  for (let seed = 1; seed <= 80; seed++) {
    const b = generateBoard('hard', 'salida', createRng({ seed }));
    const deco = decorate(b), zones = Object.values(b.zones);
    for (const building of new Set(zones.map(z => z.building).filter(Boolean))) {
      const kinds = [];
      for (const room of new Set(zones.filter(z => z.building === building).map(z => z.room))) {
        const cells = zones.filter(z => z.room === room), kind = deco.get(cells[0].id).kind;
        kinds.push(kind);
        assert.equal(new Set(cells.map(c => deco.get(c.id).kind)).size, 1);
        const pieces = cells.map(c => deco.get(c.id).piece).filter(Boolean);
        assert.ok(pieces.length <= Math.min(2, cells.length) && new Set(pieces).size === pieces.length && pieces.every(p => PIECES[kind].includes(p)));
        if (cells.length >= 3) assert.ok(kind !== 'bath', 'un salón enorme no es un baño');
        for (const c of cells) {
          const { piece, wall } = deco.get(c.id);
          if (!piece) continue;
          assert.ok(PIECE_CELLS[piece], piece);
          if (piece === 'table') { assert.equal(wall, null, 'la mesa va en el centro'); continue; }
          const next = b.zones[`${c.x + wall[0]},${c.y + wall[1]}`];
          assert.ok(!next || next.room !== c.room, `${seed} ${c.id} ${piece}: sin pared detrás`);
          assert.ok(!b.edges.some(e => (e.door || e.opening) && next && [e.a, e.b].includes(c.id) && [e.a, e.b].includes(next.id))
            || cells.length === 1, `${seed} ${c.id} ${piece}: tapa un paso`);
        }
      }
      for (const only of ['bath', 'kitchen']) assert.ok(kinds.filter(k => k === only).length <= 1, `${seed} ${building} ${kinds}`);
    }
  }
  assert.ok(existsSync(new URL('../img/muebles.png', import.meta.url)));
});
