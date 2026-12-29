import test from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, players, card, fixedRng } from './helpers.js';
import { createState } from '../js/engine/state.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { applyAction } from '../js/engine/game.js';
import { EXTRA_EQUIPMENT, WEAPONS, ITEMS } from '../js/engine/content.js';

const make = options => createState({ difficulty: 'easy', mission: 'salida', players: players(1), seed: 5, options,
  board: generateBoard('easy', 'salida', createRng({ seed: 5 })) });
// vera (p1) lleva la carta pedida en la primera mano.
const holding = key => {
  const state = stateWith();
  const vera = state.survivors[0];
  vera.hands = [card(key)];
  return { state, vera, use: extra => applyAction(state, 'p1', { type: 'use', survivorId: vera.id, slot: 0, ...extra }, fixedRng()) };
};

test('las cartas extra solo entran en el mazo si se piden', () => {
  const extra = Object.values(EXTRA_EQUIPMENT).reduce((a, b) => a + b);
  assert.equal(make({ extras: true }).decks.equipment.length, make({}).decks.equipment.length + extra);
  for (const key of Object.keys(EXTRA_EQUIPMENT)) assert.ok(WEAPONS[key] || ITEMS[key], key);
});

test('el botiquín cura una herida de alguien de tu zona y se gasta', () => {
  const { state, vera, use } = holding('medkit');
  state.survivors[1].wounds = 2;
  assert.ok(use().ok);
  assert.equal(state.survivors[1].wounds, 1);
  assert.equal(vera.id, state.survivors[0].id);
  assert.deepEqual([state.survivors[0].hands.length, state.survivors[0].actionsLeft], [0, 2]);
});

test('el botiquín no se gasta si nadie está herido', () => {
  const { state, use } = holding('medkit');
  assert.equal(use().ok, false);
  assert.equal(state.survivors[0].hands.length, 1);
});

test('la bebida energética da una acción más y no cuesta ninguna', () => {
  const { state, use } = holding('energy');
  assert.ok(use().ok);
  assert.deepEqual([state.survivors[0].actionsLeft, state.survivors[0].hands.length], [4, 0]);
});

test('con la bebida en la mano el turno no se cierra solo al gastar la última acción', () => {
  const { state } = holding('energy');
  state.survivors[0].actionsLeft = 1;
  assert.ok(applyAction(state, 'p1', { type: 'noise', survivorId: state.survivors[0].id }, fixedRng()).ok);
  assert.equal(state.survivors[0].done, false);
});

test('el petardo hace ruido en la zona elegida, no lejos', () => {
  const { state, use } = holding('firecracker');
  assert.equal(use({ zone: '3,0' }).ok, false);
  assert.ok(use({ zone: '1,0' }).ok);
  assert.equal(state.noise['1,0'], 4);
  assert.equal(state.survivors[0].hands.length, 0);
});
