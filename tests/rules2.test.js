import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, card, fixedRng } from './helpers.js';
import { visibleZones } from '../js/engine/vision.js';
import { ranged } from '../js/engine/combat.js';
import { runZombiePhase, startActivation } from '../js/engine/zombies.js';

const get = (s, id) => s.survivors.find(v => v.id === id);

test('desde un edificio se ve la calle en línea recta', () => {
  const s = stateWith({ map: 'a...' });
  s.board.edges.forEach(e => { e.open = true; });
  assert.deepEqual([...visibleZones(s.board, '0,0').keys()].sort(), ['0,0', '1,0', '2,0', '3,0']);
});
test('con Puntería los fallos no hieren a los compañeros', () => {
  const s = stateWith({ map: '....' });
  get(s, 'bruno').zone = '1,0';
  get(s, 'vera').hands = [card('pistol')];
  get(s, 'vera').skills.push('sniper');
  zombie(s, 'walker', '1,0');
  const r = ranged(s, 'vera', 0, '1,0', fixedRng([1, 1]));
  assert.deepEqual(r.friendly, []);
  assert.equal(get(s, 'bruno').wounds, 0);
});
test('Duro ignora la primera herida de cada ataque de los zombis', () => {
  const s = stateWith({ map: '....' });
  const vera = get(s, 'vera');
  vera.skills.push('tough');
  s.survivors.filter(v => v !== vera).forEach(v => { v.zone = '3,0'; });
  const z = zombie(s, 'walker', '0,0');
  for (let i = 0; i < 2; i++) { startActivation(s, [z.id || s.zombies[0].id]); runZombiePhase(s); }
  assert.equal(vera.wounds, 0);
});
