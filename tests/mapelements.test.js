import { distancesFrom } from '../js/engine/map.js';
import { EPIC } from '../js/engine/content.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, card, fixedRng, players } from './helpers.js';
import { applyAction } from '../js/engine/game.js';
import { createState } from '../js/engine/state.js';
import { generateBoard, distance } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { queueStreetSpawns } from '../js/engine/spawn.js';
import { legalTargets } from '../js/ui/targets.js';

const get = (s, id) => s.survivors.find(v => v.id === id);
const act = (s, action, dice = []) => applyAction(s, 'p1', { survivorId: 'vera', ...action }, fixedRng(dice));
function withCar(type = 'police', map = '.....') {
  const s = stateWith({ map, nPlayers: 4 });
  s.cars = [{ id: 'car0', type, zone: '0,0', riders: [], crate: type === 'muscle' }];
  return s;
}

test('subir exige zona sin zombis; dentro no se anda; bajar es libre', () => {
  const s = withCar();
  zombie(s, 'walker', '0,0');
  assert.equal(act(s, { type: 'board' }).ok, false);
  s.zombies = [];
  assert.ok(act(s, { type: 'board' }).ok);
  assert.deepEqual(s.cars[0].riders, ['vera']);
  assert.equal(act(s, { type: 'move', path: ['1,0'] }).ok, false);
  zombie(s, 'walker', '0,0');
  assert.ok(act(s, { type: 'unboard' }).ok);
});
test('conducir 1 zona no ataca; 2 zonas atropella y da los puntos al conductor', () => {
  const s = withCar();
  zombie(s, 'walker', '1,0');
  act(s, { type: 'board' });
  assert.ok(act(s, { type: 'drive', path: ['1,0'] }).ok);
  assert.equal(s.zombies.length, 1);
  assert.equal(get(s, 'vera').zone, '1,0');
  zombie(s, 'walker', '3,0');
  assert.ok(act(s, { type: 'drive', path: ['2,0', '3,0'] }, [6, 1, 1, 1]).ok);
  assert.equal(s.zombies.filter(z => z.zone === '3,0').length, 0);
  assert.equal(get(s, 'vera').xp, 1);
  assert.equal(s.cars[0].zone, '3,0');
  assert.equal(s.noise['3,0'], undefined);
});
test('el atropello no hiere a los supervivientes a pie', () => {
  const s = withCar();
  get(s, 'bruno').zone = '2,0'; get(s, 'nadia').zone = '1,0';
  zombie(s, 'walker', '2,0');
  act(s, { type: 'board' });
  act(s, { type: 'drive', path: ['1,0', '2,0'] }, [6, 1, 6]);
  assert.equal(get(s, 'bruno').wounds, 0);
  assert.equal(get(s, 'nadia').wounds, 0);
});
test('solo el conductor conduce y nunca hacia un edificio', () => {
  const s = withCar('police', '.a');
  act(s, { type: 'board' });
  assert.equal(act(s, { type: 'drive', path: ['1,0'] }).ok, false);
});
test('registrar coche de policía saca un arma', () => {
  const s = withCar();
  s.decks.equipment = [card('rifle', 'c1'), card('food', 'c2')];
  assert.ok(act(s, { type: 'search' }).ok);
  const v = get(s, 'vera');
  assert.ok([...v.hands, ...v.backpack].some(c => c.key === 'rifle'));
  assert.ok(![...v.hands, ...v.backpack].some(c => c.key === 'food'));
});
test('el deportivo lleva un arma especial', () => {
  const s = withCar('muscle');
  assert.ok(act(s, { type: 'objective' }).ok);
  assert.ok([...get(s, 'vera').hands, ...get(s, 'vera').backpack].some(c => EPIC.includes(c.key)));
  assert.equal(s.cars[0].crate, false);
});
test('objetivo de color activa su aparición y la puerta verde', () => {
  const s = stateWith({ map: '.aa', nPlayers: 4 });
  s.board.zones['0,0'].spawn = 2; s.board.zones['0,0'].color = 'blue';
  queueStreetSpawns(s);
  assert.deepEqual(s.spawnQueue, []);
  s.board.edges.find(e => e.door).lock = 'green';
  get(s, 'vera').hands = [card('axe')];
  assert.equal(act(s, { type: 'door', zone: '1,0' }).ok, false);
  s.activeColors.push('green');
  assert.ok(act(s, { type: 'door', zone: '1,0' }).ok);
  act(s, { type: 'move', path: ['1,0'] });
  Object.assign(s.board.zones['1,0'], { objective: 'food', color: 'blue' });
  assert.ok(act(s, { type: 'objective' }).ok);
  queueStreetSpawns(s);
  assert.ok(s.spawnQueue.includes('0,0'));
});
test('rutas de conducción de hasta 2 zonas', () => {
  const s = withCar();
  act(s, { type: 'board' });
  assert.deepEqual(legalTargets(s, 'p1', 'vera', 'drive').zones.sort(), ['1,0', '2,0']);
});
test('los mapas traen coches, colores y puerta verde alcanzables', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    for (let seed = 1; seed <= 100; seed++) {
      const b = generateBoard(difficulty, 'apagon', createRng({ seed }));
      const z = Object.values(b.zones);
      assert.ok(b.cars.some(c => c.type === 'police') && b.cars.some(c => c.type === 'muscle'));
      assert.ok(b.cars.every(c => b.zones[c.zone].kind === 'street' && !b.zones[c.zone].exit));
      for (const color of ['blue', 'green']) {
        assert.equal(z.filter(x => x.objective && x.color === color).length, 1);
        assert.equal(z.filter(x => x.spawn && x.color === color).length, 1);
      }
      const locked = b.edges.filter(e => e.lock === 'green');
      assert.ok(locked.length >= 1);
      assert.equal(new Set(locked.map(e => b.zones[e.a].building || b.zones[e.b].building)).size, 1);
      const inside = b.zones[locked[0].a].building || b.zones[locked[0].b].building;
      assert.notEqual(z.find(x => x.objective && x.color === 'green').building, inside);
      // Dentro de cada edificio se llega a todas las salas sin salir a la calle.
      for (const building of new Set(z.map(x => x.building).filter(Boolean))) {
        const rooms = z.filter(x => x.building === building);
        const only = { edges: b.edges.filter(e => b.zones[e.a].building === building && b.zones[e.b].building === building) };
        assert.equal(distancesFrom(only, rooms[0].id).size, rooms.length, 'salas comunicadas');
      }
      const s = createState({ difficulty, mission: 'salida', players: players(4), seed, board: b });
      assert.equal(s.cars.length, b.cars.length);
    }
  }
});
