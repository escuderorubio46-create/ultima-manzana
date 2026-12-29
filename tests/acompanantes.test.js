// Acompañantes y el resto de habilidades baratas del reglamento.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, card, zombie, fixedRng, players } from './helpers.js';
import { applyAction } from '../js/engine/game.js';
import { createState } from '../js/engine/state.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { SURVIVORS, SKILLS, SKILL_HELP } from '../js/engine/content.js';
import { targetZones } from '../js/engine/zombies.js';
import { toReorganize } from '../js/ui/plan.js';

const vera = s => s.survivors[0];
const act = (s, a, dice = []) => applyAction(s, 'p1', { survivorId: 'vera', ...a }, fixedRng(dice));
const skilled = (map, ...skills) => { const s = stateWith({ map }); vera(s).skills = skills; vera(s).hands = [card('crowbar', 'w')]; return s; };
const rescue = () => createState({ difficulty: 'easy', mission: 'rescate', players: players(4), seed: 3, board: generateBoard('easy', 'rescate', createRng({ seed: 3 })) });
const rallyAll = s => {
  Object.assign(s, { first: 0, turn: 0 });
  const civ = Object.values(s.board.zones).find(z => z.objective === 'civilian');
  vera(s).zone = civ.id;
  s.zombies = [];
  assert.ok(act(s, { type: 'objective' }).ok);
  return s.companions[0];
};

test('en Rescate el vecino pasa a ser acompañante: da su habilidad azul y hace ruido', () => {
  const s = rescue();
  const c = rallyAll(s);
  assert.equal(c.leader, 'vera');
  assert.ok(!s.survivors.some(v => v.id === c.id));
  assert.deepEqual(vera(s).extra, [SURVIVORS.find(d => d.id === c.id).skill]);
  const t = skilled('.....');
  t.companions = [{ id: 'sara', leader: 'bruno' }];
  for (const v of t.survivors) v.zone = '1,0';
  vera(t).zone = '3,0'; t.survivors[1].zone = '4,0';
  t.survivors.slice(2).forEach(v => { v.zone = '4,0'; });
  t.survivors[2].zone = '0,0'; t.survivors[3].zone = '0,0'; t.survivors[4].zone = '4,0'; t.survivors[5].zone = '3,0';
  vera(t).zone = '1,0'; t.survivors[5].zone = '1,0'; t.survivors[1].zone = '4,0'; t.survivors[2].zone = '4,0'; t.survivors[3].zone = '0,0'; t.survivors[4].zone = '0,0';
  // 4,0 tiene bruno, nadia y el acompañante: 3 de ruido contra 2.
  assert.deepEqual(targetZones(t, zombie(t, 'walker', '2,0')), ['4,0']);
});
test('el acompañante se entrega en un intercambio', () => {
  const s = rescue();
  const c = rallyAll(s);
  const o = s.survivors[1];
  o.zone = vera(s).zone;
  assert.ok(act(s, { type: 'trade', otherId: o.id, give: [`c:${c.id}`] }).ok);
  assert.equal(s.companions[0].leader, o.id);
  assert.deepEqual(vera(s).extra, []);
  assert.equal(s.survivors[1].extra.length, 1);
});
test('el acompañante ocupa sitio en el coche', () => {
  const s = skilled('....');
  s.cars = [{ zone: '0,0', type: 'muscle', riders: ['bruno', 'nadia', 'teo'] }];
  s.companions = [{ id: 'sara', leader: 'vera' }];
  assert.equal(act(s, { type: 'board' }).ok, false);
});
test('Rastreador busca en la calle; Acumulador lleva 5 en la mochila', () => {
  const s = skilled('....', 'scavenger');
  assert.ok(act(s, { type: 'search' }).ok);
  const me = { hands: [card('a'), card('b')], backpack: [1, 2, 3, 4, 5].map(i => card('food', `f${i}`)), found: [], skills: ['hoard'] };
  assert.ok(toReorganize(me, {}));
  assert.equal(toReorganize({ ...me, skills: [] }, {}), null);
});
test('Súper fuerza, Maestro de armas, Pistolero y Bárbaro', () => {
  const s = skilled('....', 'superStrength');
  zombie(s, 'colossus', '0,0');
  assert.ok(act(s, { type: 'melee', slot: 0 }, [6]).ok);
  assert.equal(s.zombies.length, 0);
  for (const [skill, key, type] of [['swordmaster', 'bat', 'melee'], ['gunslinger', 'sawedoff', 'ranged']]) {
    const t = skilled('....', skill);
    vera(t).hands = [card(key, 'a'), card(key, 'b')];
    zombie(t, 'walker', '0,0');
    const dice = type === 'melee' ? [1, 1] : [1, 1, 1, 1];
    assert.ok(act(t, { type, slot: 0, zone: '0,0' }, dice).ok, skill);
  }
  const b = skilled('....', 'barbarian');
  for (let i = 0; i < 3; i++) zombie(b, 'walker', '0,0');
  assert.ok(act(b, { type: 'melee', slot: 0 }, [6, 6, 6]).ok);
  assert.equal(b.zombies.length, 0);
});
test('A quemarropa dispara en su zona sin fuego amigo; Pulso firme no hiere', () => {
  const s = skilled('....', 'pointBlank');
  vera(s).hands = [card('rifle')];
  zombie(s, 'walker', '0,0');
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '0,0' }, [6]).ok);
  assert.equal(s.zombies.length, 0);
  const t = skilled('....', 'steadyHand');
  vera(t).hands = [card('pistol')];
  for (const v of t.survivors) v.zone = '1,0';
  vera(t).zone = '0,0';
  zombie(t, 'walker', '1,0');
  assert.ok(act(t, { type: 'ranged', slot: 0, zone: '1,0' }, [1]).ok);
  assert.equal(t.pending, null);
  assert.ok(t.survivors.every(v => !v.wounds));
});
test('Perfil bajo no recibe disparos; Recarga gratis no se descarga', () => {
  const s = skilled('....', 'freeReload');
  vera(s).hands = [card('sawedoff')];
  s.survivors.forEach(v => { v.zone = '3,0'; });
  vera(s).zone = '0,0';
  s.survivors[1].zone = '1,0'; s.survivors[1].skills = ['lowProfile'];
  zombie(s, 'walker', '1,0');
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [1, 1]).ok);
  assert.equal(s.survivors[1].wounds, 0);
  assert.ok(!vera(s).hands[0].spent);
});
test('Allanar abre sin herramienta ni ruido, con una acción gratis', () => {
  const s = skilled('.a', 'breakIn');
  vera(s).hands = [];
  assert.ok(act(s, { type: 'door', zone: '1,0' }).ok);
  assert.equal(vera(s).actionsLeft, 3);
  assert.ok(!s.noise['0,0']);
});
test('Golpe y fuga da un paso gratis tras matar; Con un 6 añade dados', () => {
  const s = skilled('....', 'hitRun');
  zombie(s, 'walker', '0,0'); zombie(s, 'walker', '0,0');
  assert.ok(act(s, { type: 'melee', slot: 0 }, [6]).ok);
  assert.ok(act(s, { type: 'move', path: ['1,0'] }).ok);
  assert.equal(vera(s).actionsLeft, 2);
  const t = skilled('....', 'sixDie');
  zombie(t, 'walker', '0,0'); zombie(t, 'walker', '0,0');
  assert.ok(act(t, { type: 'melee', slot: 0 }, [6, 5]).ok);
  assert.equal(t.zombies.length, 0);
});
test('Aguantar la nariz roba al limpiar la zona', () => {
  const s = skilled('....', 'holdNose');
  zombie(s, 'walker', '0,0');
  const before = vera(s).hands.length + vera(s).backpack.length;
  assert.ok(act(s, { type: 'melee', slot: 0 }, [6]).ok);
  assert.equal(vera(s).hands.length + vera(s).backpack.length, before + 1);
});
test('Provocar atrae zombis y Salvavidas rescata compañeros', () => {
  const s = skilled('....', 'taunt', 'lifesaver');
  zombie(s, 'walker', '2,0');
  assert.ok(act(s, { type: 'taunt', zone: '2,0' }).ok);
  assert.equal(s.zombies[0].zone, '1,0');
  s.survivors[1].zone = '1,0';
  assert.ok(act(s, { type: 'lifesaver', zone: '1,0' }).ok);
  assert.equal(s.survivors[1].zone, '0,0');
  assert.equal(vera(s).actionsLeft, 3);
});
test('Francotirador de interior ve más allá en edificios', () => {
  const s = skilled('aaaa', 'homeDefender', 'range');
  vera(s).hands = [card('rifle')];
  zombie(s, 'walker', '3,0');
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '3,0' }, [6]).ok);
});
test('todas las habilidades tienen nombre y alguien puede ganarlas', () => {
  assert.ok(Object.keys(SKILLS).length >= 42);
  assert.deepEqual(Object.keys(SKILLS).filter(k => !SKILL_HELP[k]), []);
  const used = new Set(SURVIVORS.flatMap(d => [d.skill, 'action', ...d.orange, ...d.red]));
  assert.deepEqual(Object.keys(SKILLS).filter(k => !used.has(k)), []);
});
