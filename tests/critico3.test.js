// Segunda tanda de órdenes del crítico.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, card, zombie, fixedRng, players } from './helpers.js';
import { applyAction, settle } from '../js/engine/game.js';
import { createState } from '../js/engine/state.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { legalTargets } from '../js/ui/targets.js';

const vera = s => s.survivors[0];
const act = (s, a, dice = []) => applyAction(s, 'p1', { survivorId: 'vera', ...a }, fixedRng(dice));
const skilled = (map, ...skills) => { const s = stateWith({ map }); vera(s).skills = skills; vera(s).hands = [card('crowbar', 'w')]; return s; };
const food = () => [card('food', 'x'), card('food', 'y'), card('food', 'z')];

test('llegar a la salida con la última acción no cierra el turno: aún se puede escapar', () => {
  const s = skilled('....');
  s.board.zones['1,0'].exit = true;
  vera(s).backpack = food();
  vera(s).actionsLeft = 1;
  assert.ok(act(s, { type: 'move', path: ['1,0'] }).ok);
  assert.equal(vera(s).done, false);
  assert.ok(act(s, { type: 'escape' }).ok);
});
test('Carga: gratis a 1 o 2 zonas, incluso sin acciones, y la interfaz la ofrece', () => {
  const s = skilled('....', 'charge');
  zombie(s, 'walker', '2,0');
  vera(s).actionsLeft = 0;
  assert.ok(legalTargets(s, 'p1', 'vera', 'move').zones.includes('2,0'));
  assert.ok(act(s, { type: 'move', path: ['1,0', '2,0'] }).ok);
  const t = skilled('....', 'charge');
  zombie(t, 'walker', '1,0');
  assert.ok(act(t, { type: 'move', path: ['1,0'] }).ok);
  assert.equal(vera(t).actionsLeft, 3);
});
test('Salto atraviesa, pero paga los zombis de la zona de salida', () => {
  const s = skilled('....', 'jump');
  zombie(s, 'walker', '0,0'); zombie(s, 'walker', '1,0');
  assert.ok(act(s, { type: 'move', path: ['1,0', '2,0'] }).ok);
  assert.equal(vera(s).actionsLeft, 1);
});
test('Médico: cura en la fase final a todos los de su zona y gana puntos', () => {
  const s = skilled('....', 'medic');
  vera(s).wounds = 1; s.survivors[1].wounds = 2;
  s.survivors.forEach(v => { v.done = true; });
  s.turn = s.players.length - 1; s.first = 0;
  settle(s, fixedRng([]));
  assert.equal(s.round, 2);
  assert.equal(vera(s).wounds, 0);
  assert.equal(s.survivors[1].wounds, 1);
  assert.equal(vera(s).xp, 2);
});
test('no se pregunta por repetir si ya cae todo y no hay a quién herir', () => {
  const s = skilled('....', 'lucky');
  vera(s).hands = [card('knives', 'k')];
  zombie(s, 'walker', '0,0');
  assert.ok(act(s, { type: 'melee', slot: 0 }, [6, 1]).ok);
  assert.equal(s.pending, null);
});
test('el cóctel usa el disparo gratis; +1 al resultado vale en la oscuridad', () => {
  const s = skilled('....', 'freeRanged');
  vera(s).hands = [card('molotov')];
  assert.ok(act(s, { type: 'molotov', zone: '1,0' }).ok);
  assert.equal(vera(s).actionsLeft, 3);
  const t = skilled('aA', 'plusRanged');
  vera(t).hands = [card('pistol')];
  zombie(t, 'walker', '1,0');
  assert.ok(act(t, { type: 'ranged', slot: 0, zone: '1,0' }, [5]).ok);
  assert.equal(t.zombies.length, 0);
});
test('sin la opción de oscuridad no hay penalización', () => {
  const s = skilled('aA');
  s.options = { dark: false };
  vera(s).hands = [card('pistol')];
  zombie(s, 'walker', '1,0');
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [4]).ok);
  assert.equal(s.zombies.length, 0);
});
test('Regeneración y búsqueda múltiple', () => {
  const s = skilled('aa', 'searchAgain', 'regen');
  vera(s).hands = [];
  assert.ok(act(s, { type: 'search' }).ok);
  assert.ok(act(s, { type: 'search' }).ok);
  vera(s).wounds = 2;
  s.zombies = [];
  s.survivors.forEach(v => { v.done = true; });
  s.activeSurvivor = null; s.turn = s.players.length - 1; s.first = 0;
  settle(s, fixedRng([]));
  assert.equal(vera(s).wounds, 0);
});
const game = (mission, seed = 3) => createState({ difficulty: 'medium', mission, players: players(4), seed, board: generateBoard('medium', mission, createRng({ seed })) });
test('Limpieza: se gana cerrando todas las entradas de zombis', () => {
  for (let seed = 1; seed <= 30; seed++) assert.ok(game('limpieza', seed));
  const s = game('limpieza');
  Object.assign(s, { first: 0, turn: 0 });
  const spawns = Object.values(s.board.zones).filter(z => z.spawn);
  for (const z of spawns.slice(1)) delete z.spawn;
  vera(s).zone = spawns[0].id;
  assert.ok(applyAction(s, 'p1', { type: 'neutralize', survivorId: 'vera' }, fixedRng([])).ok);
  assert.equal(s.result, 'won');
});
test('Arsenal: 4 cajas de armas y salir; Leyenda: llegar a rojo', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const z = Object.values(generateBoard('medium', 'arsenal', createRng({ seed })).zones);
    assert.equal(z.filter(x => x.objective === 'crate').length, 4);
  }
  const s = game('arsenal');
  s.crates = 4;
  for (const v of s.survivors) s.board.zones[v.zone].exit = true;
  settle(s, createRng({ seed: 1 }));
  assert.equal(s.result, 'won');
  const t = game('leyenda');
  t.survivors[0].xp = 43;
  settle(t, createRng({ seed: 1 }));
  assert.equal(t.result, 'won');
});
