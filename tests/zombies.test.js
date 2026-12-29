import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie } from './helpers.js';
import { targetZones, startActivation, runZombiePhase, resolveWounds, resolveSplit } from '../js/engine/zombies.js';
import { getSurvivor } from '../js/engine/state.js';

const go = s => { startActivation(s, s.zombies.map(z => z.id)); runZombiePhase(s); };
const put = (s, map) => s.survivors.forEach(v => { v.zone = map[v.id] ?? map.rest; });

test('va a la zona visible más ruidosa', () => {
  const s = stateWith({ map: '.....' });
  put(s, { iker: '0,0', rest: '4,0' });
  const z = zombie(s, 'walker', '2,0');
  assert.deepEqual(targetZones(s, z), ['4,0']);
  go(s);
  assert.equal(z.zone, '3,0');
});
test('sin ver a nadie va a la más ruidosa; sin camino abierto no se mueve', () => {
  const s = stateWith({ map: '..a' });
  put(s, { rest: '2,0' });
  const z = zombie(s, 'walker', '0,0');
  go(s); go(s);
  assert.equal(z.zone, '0,0');
});
test('atacar impide moverse; un solo superviviente recibe solo', () => {
  const s = stateWith({ map: '...' });
  put(s, { iker: '0,0', rest: '2,0' });
  const z = zombie(s, 'walker', '0,0');
  go(s);
  assert.equal(z.zone, '0,0');
  assert.equal(getSurvivor(s, 'iker').wounds, 1);
  assert.equal(s.pending, null);
});
test('varios supervivientes: se decide quién recibe', () => {
  const s = stateWith({ map: '...' });
  zombie(s, 'walker', '0,0'); zombie(s, 'walker', '0,0');
  go(s);
  assert.equal(s.pending.kind, 'wounds');
  resolveWounds(s, 'iker'); resolveWounds(s, 'lola');
  assert.equal(s.pending, null);
  assert.equal(getSurvivor(s, 'iker').wounds, 1);
  assert.equal(getSurvivor(s, 'lola').wounds, 1);
});
test('duro ignora 1 herida por fase', () => {
  const s = stateWith({ map: '...' });
  put(s, { iker: '0,0', rest: '2,0' });
  getSurvivor(s, 'iker').skills.push('tough');
  zombie(s, 'walker', '0,0'); zombie(s, 'walker', '0,0');
  go(s);
  assert.equal(getSurvivor(s, 'iker').wounds, 1);
});
test('corredor actúa dos veces', () => {
  const s = stateWith({ map: '.....' });
  put(s, { rest: '4,0' });
  const z = zombie(s, 'runner', '0,0');
  startActivation(s, [z.id]); startActivation(s, [z.id]); runZombiePhase(s);
  assert.equal(z.zone, '2,0');
});
test('rutas empatadas dividen y el resto impar se decide', () => {
  const s = stateWith({ map: '...\n...\n...' });
  s.board.edges = s.board.edges.filter(e => e.a !== '1,1' && e.b !== '1,1');
  s.board.zones['1,1'].kind = 'building';
  put(s, { rest: '2,2' });
  s.noise = {};
  const zs = [0, 1, 2].map(() => zombie(s, 'walker', '0,0'));
  go(s);
  assert.equal(s.pending.kind, 'split');
  resolveSplit(s, '1,0');
  assert.equal(s.pending, null);
  assert.deepEqual(zs.map(z => z.zone).sort(), ['0,1', '1,0', '1,0']);
});
