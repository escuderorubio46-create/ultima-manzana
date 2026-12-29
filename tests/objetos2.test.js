import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, fixedRng, card } from './helpers.js';
import { move, openDoor } from '../js/engine/survivor.js';
import { ranged } from '../js/engine/combat.js';
import { use } from '../js/engine/items.js';
import { getSurvivor } from '../js/engine/state.js';
import { EXTRA_EQUIPMENT, ITEMS } from '../js/engine/content.js';

// Iker sin habilidades que se crucen: se usa a Bruno, que no escabulle ni corre.
const setup = map => {
  const s = stateWith({ map });
  s.survivors.forEach(v => { v.zone = '0,0'; });
  return [s, getSurvivor(s, 'bruno')];
};

test('las zapatillas y el bote de humo evitan el coste de salir entre zombis', () => {
  for (const give of [v => { v.backpack = [card('boots', 'k')]; }, v => { v.hands = [card('smoke', 'k')]; }]) {
    const [s, v] = setup('...');
    zombie(s, 'walker', '0,0'); zombie(s, 'walker', '0,0');
    give(v);
    if (v.hands[0]?.key === 'smoke') { assert.ok(use(s, 'bruno', 0).ok); assert.equal(v.actionsLeft, 3); assert.equal(v.hands.length, 0); }
    assert.ok(move(s, 'bruno', ['1,0']).ok);
    assert.equal(v.actionsLeft, 2);
  }
});

test('los prismáticos dan un punto de alcance', () => {
  const [s, v] = setup('....');
  v.hands = [card('pistol', 'p')];
  zombie(s, 'walker', '2,0');
  assert.equal(ranged(s, 'bruno', 0, '2,0', fixedRng([6])).ok, false);
  v.backpack = [card('binoculars', 'b')];
  assert.ok(ranged(s, 'bruno', 0, '2,0', fixedRng([6])).ok);
});

test('las vendas curan una herida propia sin gastar acción', () => {
  const [s, v] = setup('..');
  v.hands = [card('bandage', 'v')];
  assert.equal(use(s, 'bruno', 0).ok, false);
  v.wounds = 2;
  assert.ok(use(s, 'bruno', 0).ok);
  assert.deepEqual([v.wounds, v.actionsLeft, v.hands.length], [1, 3, 0]);
});

test('con el aceite la puerta se fuerza sin ruido', () => {
  const [s, v] = setup('.a');
  v.hands = [card('axe', 'h')];
  v.backpack = [card('oil', 'o')];
  assert.ok(openDoor(s, 'bruno', '1,0').ok);
  assert.equal(s.noise['0,0'], undefined);
});

test('la ganzúa abre una puerta sin arma ni ruido y se gasta', () => {
  const [s, v] = setup('.a');
  v.hands = [];
  v.backpack = [card('lockpick', 'g')];
  assert.ok(openDoor(s, 'bruno', '1,0').ok);
  assert.deepEqual([v.backpack.length, s.noise['0,0'], v.actionsLeft], [0, undefined, 2]);
});

test('los objetos nuevos salen con las cartas extra', () => {
  for (const key of ['boots', 'smoke', 'binoculars', 'bandage', 'oil', 'lockpick']) assert.ok(ITEMS[key] && EXTRA_EQUIPMENT[key], key);
});
