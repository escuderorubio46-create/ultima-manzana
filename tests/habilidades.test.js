// Habilidades de la 2ª edición, intercambio y coche.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, card, zombie, fixedRng } from './helpers.js';
import { applyAction } from '../js/engine/game.js';
import { generateBoard, distancesFrom } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { SURVIVORS, SKILLS } from '../js/engine/content.js';

const vera = s => s.survivors[0];
const act = (s, a, dice = []) => applyAction(s, 'p1', { survivorId: 'vera', ...a }, fixedRng(dice));
const skilled = (map, ...skills) => { const s = stateWith({ map }); vera(s).skills = skills; vera(s).hands = [card('crowbar', 'w')]; return s; };

test('cada habilidad de un personaje existe y no repite', () => {
  for (const d of SURVIVORS) {
    const all = [d.skill, ...d.orange, ...d.red];
    for (const k of all) assert.ok(SKILLS[k], k);
    assert.equal(new Set(all).size, all.length, d.id);
  }
});
test('combate cuerpo a cuerpo gratis: el primero no gasta acción', () => {
  const s = skilled('....', 'freeMelee');
  zombie(s, 'walker', '0,0'); zombie(s, 'walker', '0,0');
  assert.ok(act(s, { type: 'melee', slot: 0 }, [6]).ok);
  assert.equal(vera(s).actionsLeft, 3);
  assert.ok(act(s, { type: 'melee', slot: 0 }, [6]).ok);
  assert.equal(vera(s).actionsLeft, 2);
});
test('+1 al resultado cuerpo a cuerpo', () => {
  const s = skilled('....', 'plusMelee');
  vera(s).hands = [card('crowbar')];
  zombie(s, 'walker', '0,0');
  assert.ok(act(s, { type: 'melee', slot: 0 }, [3]).ok);
  assert.equal(s.zombies.length, 0);
});
test('segador: un acierto se lleva a dos iguales', () => {
  const s = skilled('....', 'reaper');
  zombie(s, 'walker', '0,0'); zombie(s, 'walker', '0,0'); zombie(s, 'walker', '0,0');
  assert.ok(act(s, { type: 'melee', slot: 0 }, [6]).ok);
  assert.equal(s.zombies.length, 1);
});
test('ambidiestro: dos armas iguales cualesquiera disparan juntas', () => {
  const s = skilled('....', 'ambidextrous');
  vera(s).hands = [card('shotgun', 'a'), card('shotgun', 'b')];
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [1, 1, 1, 1]).ok);
});
test('empujón: saca a todos los zombis de la zona, una vez por turno', () => {
  const s = skilled('....', 'shove');
  zombie(s, 'walker', '0,0'); zombie(s, 'brute', '0,0');
  assert.ok(act(s, { type: 'shove', zone: '1,0' }).ok);
  assert.ok(s.zombies.every(z => z.zone === '1,0'));
  assert.equal(vera(s).actionsLeft, 3);
});
test('salto: 2 zonas por 1 acción atravesando zombis', () => {
  const s = skilled('....', 'jump');
  zombie(s, 'walker', '0,0'); zombie(s, 'walker', '1,0');
  assert.ok(act(s, { type: 'move', path: ['1,0', '2,0'] }).ok);
  assert.equal(vera(s).actionsLeft, 1);
});
test('carga: hasta 2 zonas gratis si acaba entre zombis', () => {
  const s = skilled('....', 'charge');
  zombie(s, 'walker', '2,0');
  assert.ok(act(s, { type: 'move', path: ['1,0', '2,0'] }).ok);
  assert.equal(vera(s).actionsLeft, 3);
});
test('zancada: 2 zonas por acción', () => {
  const s = skilled('.....', 'stride');
  assert.ok(act(s, { type: 'move', path: ['1,0', '2,0'] }).ok);
  assert.ok(act(s, { type: 'move', path: ['3,0', '4,0'] }).ok);
  assert.equal(vera(s).actionsLeft, 1);
});
test('tras intercambiar, los dos reorganizan gratis', () => {
  const s = stateWith({ map: '....' });
  assert.ok(act(s, { type: 'trade', otherId: 'bruno', give: [vera(s).hands[0].id], take: [] }).ok);
  assert.equal(vera(s).freeReorg, true);
  assert.equal(s.survivors[1].freeReorg, true);
});
test('coche: cambiar de asiento, sin vuelta en U y 3 dados al atropellar', () => {
  const s = stateWith({ map: '....' });
  s.cars = [{ id: 'car0', type: 'police', zone: '0,0', riders: ['bruno', 'vera'], crate: false }];
  assert.equal(act(s, { type: 'drive', path: ['1,0'] }).ok, false);
  assert.ok(act(s, { type: 'seat' }).ok);
  assert.equal(s.cars[0].riders[0], 'vera');
  assert.equal(act(s, { type: 'drive', path: ['1,0', '0,0'] }).ok, false);
  zombie(s, 'walker', '1,0');
  assert.ok(act(s, { type: 'drive', path: ['1,0', '2,0'] }, [6, 6, 6]).ok);
});

test('dentro de un edificio hay paredes: cada casilla es una sala y todas siguen conectadas', () => {
  let walls = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const b = generateBoard('medium', 'salida', createRng({ seed }));
    const reach = distancesFrom(b, Object.values(b.zones).find(z => z.start).id, true);
    assert.equal(reach.size, Object.keys(b.zones).length, `semilla ${seed}`);
    for (const z of Object.values(b.zones)) for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const n = b.zones[`${z.x + dx},${z.y + dy}`];
      if (n && z.building && n.building === z.building && !b.edges.some(e => e.a === z.id && e.b === n.id)) walls++;
    }
  }
  assert.ok(walls > 300, `paredes: ${walls}`);
});
