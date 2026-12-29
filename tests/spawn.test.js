import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, fixedRng } from './helpers.js';
import { dangerLevel, runSpawn, spawnBuilding, chooseSkill, gainXp } from '../js/engine/spawn.js';
import { SPAWN_DECK } from '../js/engine/content.js';
import { getSurvivor } from '../js/engine/state.js';

const rng = fixedRng();
const id = (kind, type) => SPAWN_DECK.find(c => c.kind === kind && c.type === type).id;
const deck = (s, ...ids) => { s.decks.spawn = ids.reverse(); };
function setup(map = '.....') {
  const s = stateWith({ map });
  s.survivors.forEach(v => { v.zone = '4,0'; });
  s.board.zones['0,0'].spawn = 1;
  return s;
}

test('nivel por el máximo de puntos', () => {
  const s = setup();
  for (const [xp, level] of [[6, 'blue'], [7, 'yellow'], [19, 'orange'], [43, 'red']]) {
    getSurvivor(s, 'iker').xp = xp;
    assert.equal(dangerLevel(s), level);
  }
});
test('aparición en orden de zonas', () => {
  const s = setup();
  s.board.zones['1,0'].spawn = 2;
  deck(s, id('spawn', 'walker'), id('spawn', 'brute'));
  runSpawn(s, rng);
  assert.deepEqual(s.zombies.map(z => [z.type, z.zone]), [['walker', '0,0'], ['brute', '1,0']]);
});
test('ataque inmediato mueve solo a los recién salidos', () => {
  const s = setup();
  const old = zombie(s, 'walker', '1,0');
  deck(s, id('rush', 'walker'));
  runSpawn(s, rng);
  assert.equal(old.zone, '1,0');
  assert.ok(s.zombies.slice(1).every(z => z.zone === '1,0'));
});
test('activación extra no hace nada en azul y sí en amarillo', () => {
  const s = setup();
  const z = zombie(s, 'walker', '1,0');
  deck(s, id('extra', 'walker'));
  runSpawn(s, rng);
  assert.equal(z.zone, '1,0');
  getSurvivor(s, 'iker').xp = 7;
  deck(s, id('extra', 'walker'));
  runSpawn(s, rng);
  assert.equal(z.zone, '2,0');
});
test('el coloso sale también en nivel azul y en fácil', () => {
  const s = setup();
  deck(s, id('colossus', 'colossus'));
  runSpawn(s, rng);
  assert.deepEqual(s.zombies.map(z => [z.type, z.zone]), [['colossus', '0,0']]);
});
test('reserva agotada: se colocan los que quedan y se activan', () => {
  const s = setup();
  for (let i = 0; i < 40; i++) zombie(s, 'walker', '1,0');
  deck(s, id('spawn', 'walker'));
  runSpawn(s, rng);
  assert.equal(s.zombies.length, 40);
  assert.ok(s.zombies.every(z => z.zone === '2,0'));
});
test('mazo vacío rebaraja el descarte', () => {
  const s = setup();
  s.decks.spawn = []; s.decks.spawnDiscard = [id('spawn', 'runner')];
  runSpawn(s, rng);
  assert.equal(s.zombies[0].type, 'runner');
});
test('en edificios solo en zonas oscuras', () => {
  const s = setup('.aAa.');
  deck(s, id('spawn', 'walker'));
  spawnBuilding(s, 'a', rng);
  assert.deepEqual(s.zombies.map(z => z.zone), ['2,0']);
});
test('naranja encola habilidad', () => {
  const s = setup();
  gainXp(s, 'iker', 19);
  assert.equal(getSurvivor(s, 'iker').actionsLeft, 4);
  assert.deepEqual(s.skillQueue, [{ survivorId: 'iker', level: 'orange' }]);
  chooseSkill(s, 'range');
  assert.ok(getSurvivor(s, 'iker').skills.includes('range'));
});
test('la carta del coloso explica por qué no aparece ninguno', () => {
  const s = setup();
  deck(s, id('colossus', 'colossus'));
  runSpawn(s, rng);
  assert.equal(s.shown.at(-1).note, undefined);
  deck(s, id('colossus', 'colossus'));
  runSpawn(s, rng);
  assert.match(s.shown.at(-1).note, /se activa/);
  assert.equal(s.zombies.filter(z => z.type === 'colossus').length, 1);
  assert.ok(!s.log.some(e => e.text.includes('0 coloso')));
});
