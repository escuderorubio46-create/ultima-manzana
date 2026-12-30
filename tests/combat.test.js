import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, card, fixedRng } from './helpers.js';
import { melee, ranged, throwMolotov, resolveReroll } from '../js/engine/combat.js';
import { getSurvivor } from '../js/engine/state.js';

function setup(id, weapons, map = '......') {
  const s = stateWith({ map });
  const v = getSurvivor(s, id);
  v.hands = weapons.map((k, i) => card(k, `w${i}`));
  return [s, v];
}
const types = s => s.zombies.map(z => z.type).sort();

test('acierta con dado >= precisión; daño 1 no mata robusto', () => {
  const [s, v] = setup('bruno', ['crowbar']);
  zombie(s, 'walker', '0,0'); zombie(s, 'brute', '0,0');
  melee(s, 'bruno', 0, [], fixedRng([3]));
  assert.equal(s.zombies.length, 2);
  melee(s, 'bruno', 0, [], fixedRng([4]));
  assert.deepEqual(types(s), ['brute']);
  assert.equal(v.xp, 1);
  melee(s, 'bruno', 0, [], fixedRng([6]));
  assert.equal(s.zombies.length, 1);
});
test('coloso solo cae con daño 3 o cóctel', () => {
  const [s, v] = setup('bruno', ['axe']);
  zombie(s, 'colossus', '0,0');
  melee(s, 'bruno', 0, [], fixedRng([6]));
  assert.equal(s.zombies.length, 1);
  v.skills.push('damageMelee');
  melee(s, 'bruno', 0, [], fixedRng([6]));
  assert.equal(s.zombies.length, 0);
  assert.equal(v.xp, 5);
});
test('prioridad a distancia: robusto, caminante, corredor; puntería elige', () => {
  const [s] = setup('bruno', ['pistol']);
  const r = zombie(s, 'runner', '1,0'); zombie(s, 'walker', '1,0'); zombie(s, 'brute', '1,0');
  ranged(s, 'bruno', 0, '1,0', fixedRng([6]));
  assert.deepEqual(types(s), ['brute', 'runner', 'walker']); // el acierto va al robusto y no le basta
  const [t] = setup('iker', ['pistol']);
  zombie(t, 'brute', '1,0'); const run = zombie(t, 'runner', '1,0');
  ranged(t, 'iker', 0, '1,0', fixedRng([6]), { targetIds: [run.id] });
  assert.deepEqual(types(t), ['brute']);
  assert.ok(r);
});
test('los fallos no hieren a nadie, ni a distancia ni cuerpo a cuerpo', () => {
  const [s] = setup('bruno', ['pistol']);
  s.survivors.forEach(v => { v.zone = '0,0'; });
  getSurvivor(s, 'lola').zone = '1,0';
  zombie(s, 'walker', '1,0');
  ranged(s, 'bruno', 0, '1,0', fixedRng([1]));
  assert.equal(getSurvivor(s, 'lola').wounds, 0);
  const [t] = setup('bruno', ['bat']);
  zombie(t, 'walker', '0,0');
  melee(t, 'bruno', 0, [], fixedRng([1]));
  assert.ok(t.survivors.every(v => v.wounds === 0));
});
test('las armas duales suman dados', () => {
  const [s] = setup('bruno', ['pistol', 'pistol']);
  zombie(s, 'walker', '1,0'); zombie(s, 'walker', '1,0');
  ranged(s, 'bruno', 0, '1,0', fixedRng([5, 5]));
  assert.equal(s.zombies.length, 0);
  const [t] = setup('lola', ['knives', 'knives']);
  zombie(t, 'walker', '0,0'); zombie(t, 'walker', '0,0');
  melee(t, 'lola', 0, [], fixedRng([5, 5, 1, 1]));
  assert.equal(t.zombies.length, 0);
});
test('bonificaciones solo a su tipo de ataque', () => {
  const [s, v] = setup('bruno', ['pistol']);
  v.skills.push('diceMelee');
  zombie(s, 'walker', '1,0'); zombie(s, 'walker', '1,0');
  ranged(s, 'bruno', 0, '1,0', fixedRng([6]));
  assert.equal(s.zombies.length, 1);
  assert.equal(ranged(s, 'bruno', 0, '2,0', fixedRng([6])).ok, false);
  v.skills.push('range'); v.actionsLeft = 3; zombie(s, 'walker', '2,0');
  assert.ok(ranged(s, 'bruno', 0, '2,0', fixedRng([6])).ok);
});
test('zona oscura exige 6 salvo linterna', () => {
  const [s, v] = setup('bruno', ['pistol'], '.A');
  s.options.dark = true;
  s.board.edges[0].open = true;
  zombie(s, 'walker', '1,0');
  ranged(s, 'bruno', 0, '1,0', fixedRng([5]));
  assert.equal(s.zombies.length, 1);
  v.backpack = [card('flashlight')];
  v.hands.push(card('flashlight', 'f'));
  ranged(s, 'bruno', 0, '1,0', fixedRng([5]));
  assert.equal(s.zombies.length, 0);
});
test('afortunado repite la tirada si no acierta nada', () => {
  const [s, v] = setup('bruno', ['bat']);
  v.skills.push('lucky');
  zombie(s, 'walker', '0,0');
  melee(s, 'bruno', 0, [], fixedRng([1]));
  assert.equal(s.pending.kind, 'reroll');
  assert.ok(resolveReroll(s, 'reroll', fixedRng([6])));
  assert.equal(s.zombies.length, 0);
});
test('cóctel mata todos los zombis de la zona sin herir a los supervivientes', () => {
  const [s, v] = setup('bruno', ['molotov']);
  zombie(s, 'colossus', '1,0'); zombie(s, 'walker', '1,0');
  getSurvivor(s, 'lola').zone = '1,0';
  assert.ok(throwMolotov(s, 'bruno', '1,0').ok);
  assert.equal(s.zombies.length, 0);
  assert.equal(v.xp, 6);
  assert.equal(getSurvivor(s, 'lola').wounds, 0);
  assert.equal(s.result, null);
  assert.equal(v.hands.length, 0);
});

test('objetivos repetidos no matan de más ni dan puntos dobles', () => {
  const [s, v] = setup('bruno', ['knives', 'knives']);
  const a = zombie(s, 'walker', '0,0'); zombie(s, 'walker', '0,0'); zombie(s, 'walker', '0,0');
  melee(s, 'bruno', 0, [a.id, a.id, a.id, a.id], fixedRng([6, 6, 6, 6]));
  assert.equal(s.zombies.length, 0);
  assert.equal(v.xp, 3);
  const [t, u] = setup('iker', ['pistol', 'pistol']);
  const b = zombie(t, 'walker', '1,0'); zombie(t, 'brute', '1,0');
  ranged(t, 'iker', 0, '1,0', fixedRng([6, 6]), { targetIds: [b.id, b.id] });
  assert.deepEqual(types(t), ['brute']);
  assert.equal(u.xp, 1);
});

test('un arma de fuego no sirve para golpear cuerpo a cuerpo', () => {
  const [s] = setup('bruno', ['pistol']);
  zombie(s, 'walker', '0,0');
  assert.equal(melee(s, 'bruno', 0, [], fixedRng([6])).ok, false);
  assert.ok(ranged(s, 'bruno', 0, '0,0', fixedRng([6])).ok);
});
