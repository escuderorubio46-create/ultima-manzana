// Ideas de la lluvia de ideas que aprobó el crítico.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, card, zombie, fixedRng, players } from './helpers.js';
import { applyAction, settle } from '../js/engine/game.js';
import { createState } from '../js/engine/state.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { spawnBuilding } from '../js/engine/spawn.js';
import { SPAWN_DECK } from '../js/engine/content.js';
import { odds } from '../js/ui/odds.js';
import { keyAction } from '../js/ui/keys.js';
import { createHost } from '../js/net/host.js';
import { joinRoom } from '../js/net/guest.js';
import { network, memory, tick } from './net-fake.js';

const vera = s => s.survivors[0];
const act = (s, a) => applyAction(s, 'p1', { survivorId: 'vera', ...a }, fixedRng([]));
const game = (mission, seed = 3) => {
  const s = createState({ difficulty: 'medium', mission, players: players(4), seed, board: generateBoard('medium', mission, createRng({ seed })) });
  return Object.assign(s, { first: 0, turn: 0 });
};
const zones = s => Object.values(s.board.zones);

test('Barricadas: con las herramientas se tapian las puertas del refugio y se gana', () => {
  for (let seed = 1; seed <= 60; seed++) assert.ok(game('barricadas', seed));
  const s = game('barricadas');
  const broken = s.board.edges.filter(e => e.broken);
  assert.ok(broken.length >= 2 && broken.every(e => e.door && e.open));
  const outside = e => (s.board.zones[e.a].room ? e.b : e.a);
  const inside = e => (outside(e) === e.a ? e.b : e.a);
  vera(s).zone = outside(broken[0]);
  assert.equal(act(s, { type: 'barricade', zone: inside(broken[0]) }).ok, false);
  s.collected = 2;
  vera(s).tools = 2;
  for (const e of broken) {
    vera(s).zone = outside(s.board.edges.find(x => x.a === e.a && x.b === e.b));
    vera(s).actionsLeft = 3; vera(s).done = false;
    assert.ok(act(s, { type: 'barricade', zone: vera(s).zone === e.a ? e.b : e.a }).ok);
  }
  assert.ok(s.board.edges.filter(e => e.broken).every(e => !e.open && e.barred));
  assert.equal(s.result, 'won');
});
test('Cortar la calle: los dos coches en la zona marcada y sin zombis', () => {
  for (let seed = 1; seed <= 60; seed++) assert.equal(zones(game('corte', seed)).filter(z => z.target).length, 1);
  const s = game('corte');
  const target = zones(s).find(z => z.target).id;
  s.cars.slice(0, 2).forEach(c => { c.zone = target; });
  zombie(s, 'walker', target);
  settle(s, createRng({ seed: 1 }));
  assert.equal(s.result, null);
  s.zombies = [];
  settle(s, createRng({ seed: 1 }));
  assert.equal(s.result, 'won');
});
test('Alarma: hace 3 de ruido y se pierde si un zombi se activa en ella', () => {
  for (let seed = 1; seed <= 60; seed++) assert.equal(zones(game('alarma', seed)).filter(z => z.alarm).length, 1);
  const s = game('alarma');
  const alarm = zones(s).find(z => z.alarm).id;
  zombie(s, 'walker', alarm);
  s.zphase = { queue: [], passes: [[s.zombies[0].id]] };
  s.survivors.forEach(v => { v.done = true; });
  settle(s, createRng({ seed: 1 }));
  assert.equal(s.result, 'lost');
});
test('en la sala se elige qué colosos pueden salir', () => {
  const s = stateWith({ map: '.A' });
  s.options = { colossi: ['howler'] };
  s.difficulty = 'hard';
  s.decks.spawn = [SPAWN_DECK.find(c => c.kind === 'colossus').id];
  spawnBuilding(s, 'a', fixedRng([]));
  assert.equal(s.zombies[0].variant, 'howler');
});
test('probabilidades: dados, acierto, daño y media', () => {
  const s = stateWith();
  vera(s).skills = ['diceMelee', 'plusMelee'];
  vera(s).hands = [card('bat')];
  assert.deepEqual(odds(s, 'vera', 0), { dice: 2, acc: 2, dmg: 1, average: 1.7 });
  vera(s).hands = [card('rifle')];
  const dark = stateWith({ map: '.A' });
  dark.options.dark = true;
  dark.survivors[0].hands = [card('rifle')];
  assert.equal(odds(dark, 'vera', 0, '1,0').acc, 6);
});
test('atajos de teclado', () => {
  const key = (k, extra = {}) => keyAction({ key: k, target: { tagName: 'DIV' }, ...extra });
  assert.equal(key('m'), 'move');
  assert.equal(key(' '), 'pass');
  assert.equal(key('Escape'), 'cancel');
  assert.equal(key('m', { ctrlKey: true }), null);
  assert.equal(key('b', { target: { tagName: 'INPUT' } }), null);
});
test('quien llega tarde entra sin supervivientes; con la mesa llena, mira', async () => {
  const peerFactory = network();
  const host = createHost({ peerFactory, storage: memory(), name: 'Ana', onState() {}, probeMs: 10 });
  const guests = [];
  const join = async name => {
    const g = { errors: [] };
    g.api = joinRoom({ peerFactory, code: host.code, name, onState: v => { g.view = v; }, onError: m => g.errors.push(m), onMark: n => { g.note = n; } });
    await tick();
    return g;
  };
  for (let i = 1; i < 4; i++) guests.push(await join(`J${i}`));
  assert.ok(host.start({ difficulty: 'easy', mission: 'salida', seed: 7 }).ok);
  const late = await join('Tarde');
  assert.equal(late.view.you, 'p5');
  await join('Seis');
  const watcher = await join('Mirón');
  assert.match(watcher.view.you, /^s/);
  assert.deepEqual(watcher.view.state.decks.spawn, []);
  assert.equal(watcher.view.state.players.length, 4);
  watcher.api.act({ type: 'noise', survivorId: 'vera' });
});
