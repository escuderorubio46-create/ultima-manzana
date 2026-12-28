import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, card, fixedRng } from './helpers.js';
import { applyAction } from '../js/engine/game.js';
import { createState } from '../js/engine/state.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { legalTargets } from '../js/ui/targets.js';
import { players } from './helpers.js';

const get = (s, id) => s.survivors.find(v => v.id === id);
const act = (s, p, action, rng = fixedRng()) => applyAction(s, p, action, rng);
const passAll = (s, rng) => {
  const round = s.round;
  while (s.round === round && !s.pending && !s.result) {
    const p = s.players[s.turn].id;
    const v = s.survivors.find(x => x.ownerId === p && !x.done);
    assert.ok(act(s, p, { type: 'pass', survivorId: v.id }, rng).ok);
  }
};

test('acciones no válidas no cambian el estado', () => {
  const s = stateWith({ map: '....' });
  const reject = (p, a) => { const b = structuredClone(s); assert.equal(act(s, p, a).ok, false); assert.deepEqual(s, b); };
  reject('p2', { type: 'noise', survivorId: 'bruno' });       // fuera de turno
  reject('p1', { type: 'noise', survivorId: 'bruno' });       // ajeno
  reject('p1', { type: 'resolve', choice: 'vera' });
  reject('p1', { type: 'volar', survivorId: 'vera' });
  reject('p1', { type: 'move', survivorId: 'vera' });
  for (let i = 0; i < 3; i++) act(s, 'p1', { type: 'noise', survivorId: 'vera' });
  act(s, 'p1', { type: 'pass', survivorId: 'vera' });
  reject('p1', { type: 'noise', survivorId: 'vera' });
  s.result = 'lost';
  reject('p2', { type: 'noise', survivorId: 'bruno' });
});
test('fin de ronda: zombis, ruido fuera y pasa el primer jugador', () => {
  const s = stateWith({ map: '.....' });
  const z = zombie(s, 'walker', '4,0');
  act(s, 'p1', { type: 'noise', survivorId: 'vera' });
  passAll(s, createRng({ seed: 1 }));
  assert.equal(s.zombies.find(x => x.id === z.id).zone, '3,0');
  assert.deepEqual(s.noise, {});
  assert.equal(s.round, 2);
  assert.equal(s.first, 1);
  assert.equal(s.turn, 1);
  assert.equal(get(s, 'vera').actionsLeft, 3);
});
test('con decisión pendiente solo resuelve el primer jugador', () => {
  const s = stateWith({ map: '...' });
  zombie(s, 'walker', '0,0');
  passAll(s, createRng({ seed: 1 }));
  assert.equal(s.pending.kind, 'wounds');
  assert.equal(act(s, 'p2', { type: 'resolve', choice: 'vera' }).ok, false);
  assert.ok(act(s, 'p1', { type: 'resolve', choice: 'vera' }).ok);
  assert.equal(get(s, 'vera').wounds, 1);
  assert.equal(s.round, 2);
});
test('misiones se ganan al cumplirse', () => {
  const a = stateWith({ map: '....', mission: 'salida' });
  a.board.zones['3,0'].exit = true; a.collected = 3;
  a.survivors.forEach(v => { v.zone = '3,0'; });
  act(a, 'p1', { type: 'noise', survivorId: 'vera' });
  assert.equal(a.result, 'won');
  const b = stateWith({ map: '.aa', mission: 'apagon' });
  b.collected = 2; b.board.zones['1,0'].objective = 'generator'; get(b, 'vera').zone = '1,0';
  act(b, 'p1', { type: 'objective', survivorId: 'vera' });
  assert.equal(b.result, 'won');
  const c = stateWith({ map: '.aa', mission: 'aguantar' });
  get(c, 'vera').xp = 43;
  act(c, 'p1', { type: 'noise', survivorId: 'vera' });
  assert.equal(c.result, 'won');
});
test('el registro anota ronda, jugador y tiradas', () => {
  const s = stateWith({ map: '....' });
  get(s, 'vera').hands = [card('bat')];
  zombie(s, 'walker', '0,0');
  act(s, 'p1', { type: 'melee', survivorId: 'vera', slot: 0 }, fixedRng([5]));
  const e = s.log.at(-1);
  assert.equal(e.round, 1);
  assert.equal(e.who, 'J1');
  assert.match(e.text, /Vera.*\[5\]/);
});
test('legalTargets coincide con lo que acepta applyAction', () => {
  const s = stateWith({ map: '...aa' });
  get(s, 'vera').hands = [card('pistol')];
  zombie(s, 'walker', '2,0');
  assert.deepEqual(legalTargets(s, 'p1', 'vera', 'move').zones, ['1,0']);
  assert.deepEqual(legalTargets(s, 'p1', 'vera', 'ranged', { slot: 0 }).zones.sort(), ['0,0', '1,0']);
  assert.deepEqual(legalTargets(s, 'p2', 'vera', 'move').zones, []);
});
test('200 partidas al azar sin excepciones', () => {
  const types = ['move', 'move', 'door', 'search', 'melee', 'ranged', 'molotov', 'objective', 'noise', 'pass', 'reorganize', 'trade'];
  for (let seed = 1; seed <= 200; seed++) {
    const rng = createRng({ seed });
    const pick = a => a[Math.floor(rng.next() * a.length)];
    const difficulty = pick(['easy', 'medium', 'hard']), mission = pick(['salida', 'apagon', 'aguantar']);
    const board = generateBoard(difficulty, mission, rng);
    const s = createState({ difficulty, mission, players: players(4), seed, board });
    for (let i = 0; i < 300 && !s.result; i++) {
      if (s.pending) {
        const who = s.pending.kind === 'skill' ? get(s, s.pending.ctx.survivorId).ownerId : s.players[s.first].id;
        const kind = s.pending.kind;
        assert.ok(applyAction(s, who, { type: "resolve", choice: pick(s.pending.options) }).ok, `${seed} ${kind}`);
        continue;
      }
      const p = s.players[s.turn].id;
      const v = get(s, s.activeSurvivor) || s.survivors.find(x => x.ownerId === p && !x.done);
      assert.ok(v, `sin superviviente activo, semilla ${seed}`);
      const around = s.board.edges.filter(e => e.a === v.zone || e.b === v.zone).map(e => e.a === v.zone ? e.b : e.a);
      const type = pick(types);
      applyAction(s, p, { type, survivorId: v.id, slot: pick([0, 1]), path: [pick(around)], zone: pick([v.zone, ...around]),
        otherId: pick(s.survivors).id, hands: [...v.found, ...v.hands].slice(0, 2).map(c => c.id), backpack: [] });
      const zone = s.board.zones[v.zone];
      assert.ok(zone, `${seed}`);
    }
  }
});
