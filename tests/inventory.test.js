import { EPIC } from '../js/engine/content.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, card, fixedRng } from './helpers.js';
import { search, reorganize, trade, takeObjective, makeNoise, drawCard } from '../js/engine/survivor.js';
import { getSurvivor } from '../js/engine/state.js';

const rng = fixedRng();
function setup(id = 'iker') {
  const s = stateWith({ map: '..aa' });
  const v = getSurvivor(s, id);
  v.zone = '2,0'; v.hands = [card('bat')];
  return [s, v];
}
const deck = (s, ...keys) => { s.decks.equipment = keys.map((k, i) => card(k, `d${i}`)).reverse(); };

test('buscar: solo en edificio, sin zombis y una vez', () => {
  const [s, v] = setup();
  deck(s, 'pistol', 'axe');
  assert.ok(search(s, 'iker', rng).ok);
  assert.equal(v.hands[1].key, 'pistol');
  assert.equal(v.actionsLeft, 2);
  assert.equal(search(s, 'iker', rng).ok, false);
  v.searched = false; zombie(s, 'walker', '2,0');
  assert.equal(search(s, 'iker', rng).ok, false);
  const [t, u] = setup(); u.zone = '0,0';
  assert.equal(search(t, 'iker', rng).ok, false);
});
test('linterna roba 2; sin hueco van a "encontradas"', () => {
  const [s, v] = setup();
  v.hands = [card('bat'), card('flashlight')];
  v.backpack = [card('axe', 'a'), card('axe', 'b'), card('axe', 'c')];
  deck(s, 'pistol', 'rifle');
  search(s, 'iker', rng);
  assert.deepEqual(v.found.map(c => c.key), ['pistol', 'rifle']);
});
test('reorganizar tras buscar es gratis, respeta límites y descarta lo omitido', () => {
  const [s, v] = setup();
  deck(s, 'pistol');
  search(s, 'iker', rng);
  assert.equal(reorganize(s, 'iker', { hands: ['s', 'x', 'y'], backpack: [] }).ok, false);
  assert.ok(reorganize(s, 'iker', { hands: ['d0'], backpack: [] }).ok);
  assert.equal(v.actionsLeft, 2);
  assert.deepEqual(s.decks.equipmentDiscard.map(c => c.id), ['bat']);
  // Solo se tiraba una carta: la reorganización gratis sigue disponible.
  assert.ok(reorganize(s, 'iker', { hands: [], backpack: ['d0'] }).ok);
  assert.equal(v.actionsLeft, 2);
  assert.ok(reorganize(s, 'iker', { hands: ['d0'], backpack: [] }).ok);
  assert.equal(v.actionsLeft, 1);
});
test('intercambio exige misma zona', () => {
  const [s, v] = setup();
  assert.equal(trade(s, 'iker', 'lola', { give: ['bat'], take: [] }).ok, false);
  const l = getSurvivor(s, 'lola');
  l.zone = v.zone; l.hands = [card('axe')];
  assert.ok(trade(s, 'iker', 'lola', { give: ['bat'], take: ['axe'] }).ok);
  assert.equal(v.hands[0].key, 'axe');
  assert.equal(l.hands[0].key, 'bat');
});
test('aaahh crea un caminante', () => {
  const [s] = setup();
  deck(s, 'aaahh');
  search(s, 'iker', rng);
  assert.equal(s.zombies[0].type, 'walker');
});
test('mazo vacío baraja el descarte', () => {
  const d = [], disc = [card('axe')];
  assert.equal(drawCard(d, disc, rng).key, 'axe');
  assert.equal(disc.length, 0);
});
test('búsqueda gratis de Bruno', () => {
  const [s, v] = setup('bruno');
  deck(s, 'pistol');
  search(s, 'bruno', rng);
  assert.equal(v.actionsLeft, 3);
  assert.equal(search(s, 'bruno', rng).ok, false);
});
test('objetivo da 5 puntos; la caja da arma especial', () => {
  const [s, v] = setup();
  s.board.zones['2,0'].objective = 'food';
  assert.ok(takeObjective(s, 'iker', rng).ok);
  assert.equal(v.xp, 5);
  assert.equal(s.collected, 1);
  s.board.zones['2,0'].objective = 'crate';
  takeObjective(s, 'iker', rng);
  assert.ok(EPIC.includes(v.hands[1].key));
  assert.equal(takeObjective(s, 'iker', rng).ok, false);
});
test('hacer ruido', () => {
  const [s] = setup();
  makeNoise(s, 'iker');
  assert.equal(s.noise['2,0'], 1);
});

test('intercambio con ids repetidos o mal formados se rechaza sin tocar nada', () => {
  const [s, v] = setup();
  v.hands = [card('bat'), card('axe')];
  getSurvivor(s, 'lola').zone = v.zone;
  const before = structuredClone(s);
  assert.equal(trade(s, 'iker', 'lola', { give: ['bat', 'bat'], take: [] }).ok, false);
  assert.equal(trade(s, 'iker', 'lola', { give: 'bat', take: [] }).ok, false);
  assert.deepEqual(s, before);
});
