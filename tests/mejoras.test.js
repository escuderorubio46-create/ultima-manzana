import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, fixedRng, card } from './helpers.js';
import { drive, wound } from '../js/engine/combat.js';
import { reorganize } from '../js/engine/survivor.js';
import { use } from '../js/engine/items.js';
import { runSpawn } from '../js/engine/spawn.js';
import { runZombiePhase, startActivation } from '../js/engine/zombies.js';
import { getSurvivor } from '../js/engine/state.js';
import { applyAction } from '../js/engine/game.js';
import { SPAWN_DECK, EXTRA_EQUIPMENT, WEAPONS, ITEMS, maxWounds } from '../js/engine/content.js';

const rng = fixedRng();

test('al atropellar, un coloso no protege al zombi que sí puede caer', () => {
  const s = stateWith({ map: '...' });
  s.survivors.forEach(v => { v.zone = '0,0'; });
  s.cars = [{ id: 'car0', type: 'police', zone: '0,0', riders: ['vera'] }];
  s.zombies.push({ id: 'c', type: 'colossus', variant: 'mole', zone: '1,0' });
  zombie(s, 'brute', '1,0');
  const r = drive(s, 'vera', ['1,0', '2,0'], fixedRng([6, 6, 6]));
  assert.deepEqual(r.killed, ['brute']);
});

test('tirar una carta no gasta la reorganización gratis', () => {
  const s = stateWith();
  const v = getSurvivor(s, 'vera');
  v.hands = [card('pistol', 'a')];
  v.backpack = [card('food', 'b')];
  v.freeReorg = true;
  assert.ok(reorganize(s, 'vera', { hands: ['a'], backpack: [] }).ok);
  assert.equal(v.freeReorg, true);
});

test('el diario cuenta las heridas sobre el aguante de cada uno', () => {
  const s = stateWith({ map: '..' });
  s.survivors.forEach(v => { v.zone = v.id === 'gael' ? '0,0' : '1,0'; });
  if (!getSurvivor(s, 'gael')) s.survivors[0].id = 'gael', s.survivors[0].zone = '0,0';
  zombie(s, 'walker', '0,0');
  startActivation(s, s.zombies.map(z => z.id));
  runZombiePhase(s);
  assert.ok(s.log.some(e => e.text.includes('(1/2)')));
});

test('la carta del coloso dice qué variante es y cómo se mata', () => {
  const s = stateWith({ map: '.....' });
  s.survivors.forEach(v => { v.zone = '4,0'; });
  s.board.zones['0,0'].spawn = 1;
  s.decks.spawn = [SPAWN_DECK.find(c => c.kind === 'colossus').id];
  runSpawn(s, rng);
  assert.equal(s.shown.at(-1).variant, s.zombies[0].variant);
  assert.match(s.shown.at(-1).note, /daño 3.*cóctel/i);
});

test('el turno de los zombis queda anotado paso a paso', () => {
  const s = stateWith({ map: '....' });
  s.survivors.forEach(v => { v.zone = '3,0'; });
  zombie(s, 'walker', '0,0');
  s.replay = { n: 1, steps: [] };
  startActivation(s, s.zombies.map(z => z.id));
  runZombiePhase(s);
  assert.deepEqual(s.replay.steps[0].to, ['1,0']);
  assert.equal(s.replay.steps[0].from, '0,0');
});

test('la tirada recuerda desde dónde y hacia dónde fue', () => {
  const s = stateWith({ map: '...' });
  s.survivors.forEach(v => { v.zone = '0,0'; });
  s.board.zones['2,0'].spawn = null;
  const me = s.survivors.find(v => v.ownerId === 'p1');
  me.hands = [card('pistol', 'a')];
  zombie(s, 'walker', '1,0');
  const r = applyAction(s, 'p1', { type: 'ranged', survivorId: me.id, slot: 0, zone: '1,0' }, fixedRng([6]));
  assert.ok(r.ok, r.error);
  assert.deepEqual([s.lastRoll.from, s.lastRoll.to, s.lastRoll.ranged], ['0,0', '1,0', true]);
});

test('el chaleco para una herida y se gasta', () => {
  const s = stateWith();
  const v = getSurvivor(s, 'vera');
  v.backpack = [card('vest', 'k')];
  wound(s, v);
  assert.equal(v.wounds, 0);
  assert.equal(v.backpack.length, 0);
  wound(s, v);
  assert.equal(v.wounds, 1);
  assert.ok(maxWounds('vera') === 3);
});

test('la jeringuilla da 3 puntos y el silbato hace ruido sin gastarse', () => {
  const s = stateWith();
  const v = getSurvivor(s, 'vera');
  v.hands = [card('syringe', 'a'), card('whistle', 'b')];
  assert.ok(use(s, 'vera', 0).ok);
  assert.equal(v.xp, 3);
  assert.ok(use(s, 'vera', 0).ok);
  assert.equal(s.noise[v.zone], 3);
  assert.deepEqual(v.hands.map(c => c.key), ['whistle']);
});

test('las cartas extra traen las armas y objetos nuevos y más cócteles', () => {
  for (const key of ['spear', 'hammer', 'flaregun']) assert.ok(WEAPONS[key] && EXTRA_EQUIPMENT[key], key);
  for (const key of ['vest', 'syringe', 'whistle']) assert.ok(ITEMS[key] && EXTRA_EQUIPMENT[key], key);
  assert.equal(EXTRA_EQUIPMENT.molotov, 2);
});
