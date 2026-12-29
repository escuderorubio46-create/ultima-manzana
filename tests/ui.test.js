import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith } from './helpers.js';
import { legalTargets } from '../js/ui/targets.js';

test('carrera: rutas de hasta 3 zonas', () => {
  const s = stateWith({ map: '.....', nPlayers: 6 });
  s.turn = s.first = 3; // abre el cuarto jugador, dueño de Teo
  const t = legalTargets(s, 'p4', 'teo', 'move');
  assert.deepEqual(t.zones.sort(), ['1,0', '2,0', '3,0']);
  assert.deepEqual(t.paths['3,0'], ['1,0', '2,0', '3,0']);
});

test('con barajas ocultas, las puertas siguen siendo elegibles', () => {
  const s = stateWith({ map: '.A' });
  s.survivors.find(v => v.id === 'vera').hands = [{ id: 'x', key: 'axe' }];
  Object.assign(s.decks, { seed: 0, spawn: [], equipment: [] });
  assert.deepEqual(legalTargets(s, 'p1', 'vera', 'door').zones, ['1,0']);
});

import { placements, toReorganize, meleeNeedsAim } from '../js/ui/plan.js';

const c = id => ({ id, key: 'axe' });
const me = { hands: [c('a'), c('b')], backpack: [c('d'), c('e'), c('f')], found: [c('g')] };

test('editor de equipo: cambiar mano por encontrada sin perder otras cartas', () => {
  const plan = placements(me, {});
  assert.deepEqual(plan, { a: 'hands', b: 'hands', d: 'backpack', e: 'backpack', f: 'backpack', g: 'drop' });
  assert.deepEqual(toReorganize(me, { g: 'hands', a: 'backpack', d: 'drop' }), { hands: ['b', 'g'], backpack: ['a', 'e', 'f'] });
  assert.equal(toReorganize(me, { g: 'hands' }), null);
});
test('cualquiera con arma cuerpo a cuerpo y zombis delante puede apuntar', () => {
  const state = { zombies: [{ zone: '0,0' }] };
  assert.equal(meleeNeedsAim(state, { zone: '0,0', hands: [c('a')] }), true);
  assert.equal(meleeNeedsAim(state, { zone: '1,0', hands: [c('a')] }), false);
  assert.equal(meleeNeedsAim(state, { zone: '0,0', hands: [{ id: 'p', key: 'pistol' }] }), false);
});
