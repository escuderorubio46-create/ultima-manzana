// Reglas de la 2ª edición que no cumplíamos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, card, zombie, fixedRng } from './helpers.js';
import { applyAction, settle } from '../js/engine/game.js';
import { createState } from '../js/engine/state.js';
import { ZOMBIES } from '../js/engine/content.js';
import { boardFrom, players } from './helpers.js';

const vera = s => s.survivors[0];
const act = (s, a, dice = []) => applyAction(s, 'p1', { survivorId: 'vera', ...a }, fixedRng(dice));

test('matar un coloso cumple su objetivo secundario y cuenta', () => {
  const s = stateWith({ map: '....' });
  s.side = { key: 'coloso', done: false };
  vera(s).hands = [card('chainsaw')];
  vera(s).skills.push('damageMelee');
  zombie(s, 'colossus', '0,0');
  assert.ok(act(s, { type: 'melee', slot: 0 }, [6, 1, 1, 1, 1]).ok);
  assert.equal(s.stats.vera.abominations, 1);
  assert.equal(s.side.done, true);
});
test('reserva de miniaturas: 40 caminantes, 16 gordos, 16 corredores', () => {
  assert.deepEqual(['walker', 'brute', 'runner'].map(t => ZOMBIES[t].reserve), [40, 16, 16]);
});
test('la linterna sirve desde la mochila', () => {
  const s = stateWith({ map: 'aa' });
  vera(s).backpack = [card('flashlight')];
  s.decks.equipment = [card('food', 'd1'), card('food', 'd2')];
  assert.ok(act(s, { type: 'search' }).ok);
  assert.equal(vera(s).found.length + vera(s).hands.length + vera(s).backpack.length - 2, 2);
});
test('armas duales con +1 dado: cada una gana un dado', () => {
  const s = stateWith({ map: '....' });
  vera(s).hands = [card('pistol', 'a'), card('pistol', 'b')];
  vera(s).skills.push('diceRanged');
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [1, 1, 1, 1]).ok);
  assert.equal(s.lastRoll.rolls.length, 4);
});
test('sin camino abierto los zombis no se mueven', () => {
  const s = stateWith({ map: '.aa' });
  vera(s).zone = '2,0';
  s.survivors.forEach(v => { v.zone = '2,0'; });
  const z = zombie(s, 'walker', '0,0');
  s.zphase.passes.push([z.id]);
  settle(s, fixedRng([]));
  assert.equal(z.zone, '0,0');
});
test('la reorganización gratis se pierde si haces otra cosa', () => {
  const s = stateWith({ map: 'aa' });
  assert.ok(act(s, { type: 'search' }).ok);
  assert.ok(act(s, { type: 'noise' }).ok);
  assert.equal(vera(s).freeReorg, false);
});
test('tirar cartas es gratis', () => {
  const s = stateWith({ map: '....' });
  vera(s).hands = [card('bat', 'a'), card('axe', 'b')];
  assert.ok(act(s, { type: 'reorganize', hands: ['a'], backpack: [] }).ok);
  assert.equal(vera(s).actionsLeft, 3);
  assert.equal(vera(s).hands.length, 1);
});
test('Duro ignora solo 1 herida del fuego amigo', () => {
  const s = stateWith({ map: '....' });
  const bruno = s.survivors[1];
  bruno.zone = '1,0';
  bruno.skills.push('tough');
  vera(s).hands = [card('shotgun')];
  zombie(s, 'walker', '1,0');
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [1, 6]).ok);
  assert.equal(s.survivors[1].wounds, 1);
});
test('las cajas de armas no dan puntos y el cochazo lleva una', () => {
  const s = stateWith({ map: '....' });
  s.board.zones['0,0'].objective = 'crate';
  assert.ok(act(s, { type: 'objective' }).ok);
  assert.equal(vera(s).xp, 0);
  const board = boardFrom('....');
  board.zones['0,0'].start = true;
  board.cars = [{ type: 'muscle', zone: '1,0' }, { type: 'police', zone: '2,0' }];
  const t = createState({ difficulty: 'easy', mission: 'salida', players: players(4), seed: 3, board });
  assert.deepEqual(t.cars.map(c => c.crate), [true, false]);
});
test('empieza quien lleva el hacha inicial', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const board = boardFrom('....');
    board.zones['0,0'].start = true;
    const s = createState({ difficulty: 'easy', mission: 'salida', players: players(6), seed, board });
    const owner = s.survivors.find(v => v.hands[0].key === 'axe').ownerId;
    assert.equal(s.players[s.first].id, owner, String(seed));
    assert.equal(s.turn, s.first);
  }
});
test('¡Aaahh! respeta la reserva y activa a los caminantes si no quedan', () => {
  const s = stateWith({ map: 'aa.' });
  s.decks.equipment = [card('aaahh')];
  for (let i = 0; i < 40; i++) zombie(s, 'walker', '2,0');
  s.survivors.slice(1).forEach(v => { v.zone = '2,0'; });
  assert.ok(act(s, { type: 'search' }).ok);
  assert.equal(s.zombies.length, 40);
});

const giant = (s, variant, zone) => Object.assign(zombie(s, 'colossus', zone), { variant });

test('coloso tóxico: en su zona no se puede combatir', () => {
  const s = stateWith({ map: '....' });
  vera(s).hands = [card('pistol', 'p')];
  giant(s, 'toxic', '0,0');
  zombie(s, 'walker', '1,0');
  assert.equal(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [6]).ok, false);
});
test('cóctel en la zona del coloso blindado: solo muere él', () => {
  const s = stateWith({ map: '....' });
  vera(s).hands = [card('molotov')];
  s.survivors[1].zone = '1,0';
  giant(s, 'armored', '1,0');
  zombie(s, 'walker', '1,0');
  assert.ok(act(s, { type: 'molotov', zone: '1,0' }).ok);
  assert.deepEqual(s.zombies.map(z => z.type), ['walker']);
  assert.equal(s.survivors[1].wounds, 0);
});
test('coloso aullador: se le acierta antes que a nadie', () => {
  const s = stateWith({ map: '....' });
  vera(s).hands = [card('chainsaw')];
  vera(s).skills.push('damageMelee');
  zombie(s, 'brute', '0,0');
  giant(s, 'howler', '0,0');
  assert.ok(act(s, { type: 'melee', slot: 0 }, [6, 1, 1, 1, 1]).ok);
  assert.deepEqual(s.zombies.map(z => z.type), ['brute']);
});
test('se puede escapar al final del turno por la salida; el escapado sale de la partida', () => {
  const s = stateWith({ map: '....' });
  s.board.zones['0,0'].exit = true;
  s.survivors.slice(1).forEach(v => { v.zone = '3,0'; });
  vera(s).zone = '0,0';
  assert.equal(act(s, { type: 'escape' }).ok, false, 'sin la comida aún no');
  vera(s).backpack = [card('food', 'x'), card('food', 'y'), card('food', 'z')];
  assert.ok(act(s, { type: 'escape' }).ok);
  assert.equal(vera(s).escaped, true);
  assert.equal(s.collected, 3);
  const z = zombie(s, 'walker', '0,0');
  s.survivors.slice(1).forEach(v => { v.zone = '3,0'; });
  s.zphase.passes.push([z.id]);
  settle(s, fixedRng([]));
  assert.equal(vera(s).wounds, 0);
  assert.equal(z.zone, '1,0');
  assert.equal(s.result, null);
});
test('se gana cuando todos han escapado o están en la salida', () => {
  const s = stateWith({ map: '....' });
  s.board.zones['0,0'].exit = true;
  vera(s).backpack = [card('food', 'x'), card('food', 'y'), card('food', 'z')];
  s.survivors.slice(1).forEach(v => { v.escaped = true; v.done = true; });
  assert.ok(act(s, { type: 'escape' }).ok);
  assert.equal(s.result, 'won');
});
