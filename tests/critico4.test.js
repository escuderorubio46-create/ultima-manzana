// Errores que encontró el crítico en acompañantes y habilidades.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, card, zombie, fixedRng } from './helpers.js';
import { applyAction, settle } from '../js/engine/game.js';
import { visibleZones } from '../js/engine/vision.js';
import { exposed } from '../js/engine/survivor.js';

const vera = s => s.survivors[0];
const act = (s, a, dice = []) => applyAction(s, 'p1', { survivorId: 'vera', ...a }, fixedRng(dice));
const skilled = (map, ...skills) => { const s = stateWith({ map }); vera(s).skills = skills; vera(s).hands = [card('crowbar', 'w')]; return s; };
const away = (s, zone) => s.survivors.slice(1).forEach(v => { v.zone = zone; });

test('Carga de 1 zona solo una vez por turno y no gasta el movimiento gratis', () => {
  const s = skilled('....', 'charge', 'freeMove', 'slip');
  zombie(s, 'walker', '1,0');
  assert.ok(act(s, { type: 'move', path: ['1,0'] }).ok);
  assert.equal(vera(s).used.charge, true);
  assert.ok(!vera(s).used.freeMove);
});
test('el acompañante puede ser herido por los zombis y se pierde', () => {
  const s = skilled('....');
  away(s, '3,0');
  s.companions = [{ id: 'sara', leader: 'vera' }];
  zombie(s, 'walker', '0,0');
  s.zphase = { queue: [], passes: [[s.zombies[0].id]] };
  s.survivors.forEach(v => { v.done = true; });
  settle(s, fixedRng([]));
  assert.deepEqual(s.pending.options, ['vera', 'c:sara']);
  assert.ok(applyAction(s, 'p1', { type: 'resolve', choice: 'c:sara' }, fixedRng([])).ok);
  assert.equal(s.result, 'lost');
});
test('el fuego amigo también puede alcanzar al acompañante', () => {
  const s = skilled('....');
  vera(s).hands = [card('pistol')];
  away(s, '3,0');
  s.survivors[1].zone = '1,0';
  s.companions = [{ id: 'sara', leader: 'bruno' }];
  zombie(s, 'walker', '1,0');
  assert.deepEqual(exposed(s, 'vera', '1,0'), ['bruno', 'c:sara']);
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [1]).ok);
  assert.deepEqual(s.pending.options, ['bruno', 'c:sara']);
});
test('Experto dual mantiene abierto el turno', () => {
  const s = skilled('....', 'dualExpert');
  vera(s).hands = [card('pistol', 'a'), card('pistol', 'b')];
  vera(s).actionsLeft = 1;
  assert.ok(act(s, { type: 'noise' }).ok);
  assert.equal(vera(s).done, false);
});
test('sin destino para Provocar o Salvavidas el turno se cierra', () => {
  const s = skilled('.....', 'taunt', 'lifesaver', 'charge');
  zombie(s, 'walker', '4,0');
  away(s, '3,0');
  vera(s).actionsLeft = 1;
  assert.ok(act(s, { type: 'noise' }).ok);
  assert.equal(vera(s).done, true);
});
test('Defensor del hogar no ve lo oscuro de lejos', () => {
  const s = skilled('aaAA');
  assert.ok(!visibleZones(s.board, '0,0', true).has('2,0'));
});
test('Provocar es una activación completa: el corredor llega y ataca', () => {
  const s = skilled('....', 'taunt');
  away(s, '3,0');
  zombie(s, 'runner', '1,0');
  assert.ok(act(s, { type: 'taunt', zone: '1,0' }).ok);
  assert.equal(s.zombies[0].zone, '0,0');
  assert.equal(vera(s).wounds, 1);
});
test('la carta que no cabe al taparse la nariz queda para decidir', () => {
  const s = skilled('....', 'holdNose');
  vera(s).hands = [card('crowbar', 'w'), card('food', 'f0')];
  vera(s).backpack = [1, 2, 3].map(i => card('food', `f${i}`));
  zombie(s, 'walker', '0,0');
  assert.ok(act(s, { type: 'melee', slot: 0 }, [6]).ok);
  assert.equal(vera(s).found.length, 1);
});
