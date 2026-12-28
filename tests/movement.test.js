import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, card } from './helpers.js';
import { move, openDoor } from '../js/engine/survivor.js';
import { getSurvivor } from '../js/engine/state.js';

const MAP = '.....\n..aa.';
const get = (s, id) => getSurvivor(s, id);

test('mover cuesta 1', () => {
  const s = stateWith({ map: MAP });
  assert.ok(move(s, 'bruno', ['1,0']).ok);
  assert.equal(get(s, 'bruno').zone, '1,0');
  assert.equal(get(s, 'bruno').actionsLeft, 2);
});
test('dos zombis en origen: coste 3; sin acciones no cambia nada', () => {
  const s = stateWith({ map: MAP });
  zombie(s, 'walker', '0,0'); zombie(s, 'walker', '0,0');
  get(s, 'iker').actionsLeft = 2;
  const before = structuredClone(s);
  assert.equal(move(s, 'iker', ['1,0']).ok, false);
  assert.deepEqual(s, before);
  assert.ok(move(s, 'bruno', ['1,0']).ok);
  assert.equal(get(s, 'bruno').actionsLeft, 0);
});
test('no se atraviesan paredes ni puertas cerradas', () => {
  const s = stateWith({ map: MAP });
  get(s, 'bruno').zone = '2,0';
  assert.equal(move(s, 'bruno', ['2,1']).ok, false);
});
test('escabullirse ignora el coste por zombis', () => {
  const s = stateWith({ map: MAP });
  zombie(s, 'walker', '0,0');
  move(s, 'nadia', ['1,0']);
  assert.equal(get(s, 'nadia').actionsLeft, 2);
});
test('carrera mueve hasta 3 y para al entrar con zombis', () => {
  const s = stateWith({ map: MAP });
  zombie(s, 'walker', '2,0');
  assert.equal(move(s, 'teo', ['1,0', '2,0', '3,0']).ok, false);
  assert.ok(move(s, 'teo', ['1,0', '2,0']).ok);
  assert.equal(get(s, 'teo').actionsLeft, 2);
  assert.equal(move(s, 'bruno', ['1,0', '2,0']).ok, false);
});
test('movimiento gratis de Vera, una vez', () => {
  const s = stateWith({ map: MAP });
  move(s, 'vera', ['1,0']);
  assert.equal(get(s, 'vera').actionsLeft, 3);
  move(s, 'vera', ['2,0']);
  assert.equal(get(s, 'vera').actionsLeft, 2);
});
test('abrir puerta', () => {
  const s = stateWith({ map: MAP });
  const b = get(s, 'bruno');
  b.zone = '2,0'; b.hands = [card('pistol')];
  assert.equal(openDoor(s, 'bruno', '2,1').ok, false);
  b.hands = [card('axe')];
  const r = openDoor(s, 'bruno', '2,1');
  assert.equal(r.openedRoom, 'a');
  assert.equal(b.actionsLeft, 2);
  assert.equal(s.noise['2,0'], 1);
  assert.ok(move(s, 'bruno', ['2,1']).ok);
});
test('la palanca no hace ruido', () => {
  const s = stateWith({ map: MAP });
  const b = get(s, 'bruno');
  b.zone = '2,0'; b.hands = [card('crowbar')];
  openDoor(s, 'bruno', '2,1');
  assert.equal(s.noise['2,0'], undefined);
});
