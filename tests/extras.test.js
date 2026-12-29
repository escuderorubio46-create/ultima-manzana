import { EPIC } from '../js/engine/content.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, card, fixedRng, players } from './helpers.js';
import { applyAction, settle } from '../js/engine/game.js';
import { zombieIntent } from '../js/engine/zombies.js';
import { createState } from '../js/engine/state.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { MISSIONS, SIDE, CAMPAIGN } from '../js/engine/content.js';
import { nextChapter } from '../js/engine/campaign.js';

const vera = s => s.survivors[0];
const act = (s, a, rolls = []) => applyAction(s, 'p1', { survivorId: 'vera', ...a }, fixedRng(rolls));

test('la intención dice hacia dónde avanza cada grupo y quién atacará', () => {
  const s = stateWith({ map: '....' });
  zombie(s, 'walker', '3,0'); zombie(s, 'walker', '3,0');
  assert.deepEqual(zombieIntent(s), [{ from: '3,0', to: ['2,0'], count: 2, attack: false }]);
  s.zombies.forEach(z => { z.zone = '0,0'; });
  assert.equal(zombieIntent(s)[0].attack, true);
});
test('se cuentan bajas y búsquedas de cada superviviente', () => {
  const s = stateWith({ map: '....' });
  vera(s).hands = [card('bat')];
  zombie(s, 'walker', '0,0');
  assert.ok(act(s, { type: 'melee', slot: 0 }, [6]).ok);
  assert.equal(s.stats.vera.kills, 1);
  const t = stateWith({ map: 'aa' });
  t.decks.equipment = [card('bat')];
  assert.ok(act(t, { type: 'search' }).ok);
  assert.equal(t.stats.vera.searches, 1);
});
test('hay misiones de dos fases', () => {
  for (const id of ['evacuacion', 'fumigacion']) assert.ok(MISSIONS[id].escape && !MISSIONS[id].cards && MISSIONS[id].count, id);
});
test('cumplir el objetivo secundario da un arma especial una sola vez', () => {
  const s = stateWith({ map: '....' });
  s.side = { key: 'coloso', done: false };
  s.stats.vera.abominations = 1;
  settle(s, fixedRng([]));
  assert.equal(s.side.done, true);
  const epics = () => s.survivors.flatMap(v => [...v.hands, ...v.backpack, ...v.found]).filter(c => EPIC.includes(c.key)).length;
  assert.equal(epics(), 1);
  settle(s, fixedRng([]));
  assert.equal(epics(), 1);
});
test('cada partida trae un objetivo secundario conocido', () => {
  const s = createState({ difficulty: 'easy', mission: 'salida', players: players(4), seed: 5, board: generateBoard('easy', 'salida', createRng({ seed: 5 })) });
  assert.ok(SIDE[s.side.key]);
  assert.equal(s.side.done, false);
});
test('la campaña encadena tres misiones conservando el arma', () => {
  assert.equal(CAMPAIGN.length, 3);
  const base = { players: players(4), seed: 2 };
  const first = createState({ ...base, difficulty: 'easy', mission: CAMPAIGN[0], board: generateBoard('easy', CAMPAIGN[0], createRng({ seed: 2 })), campaign: { chapter: 0 } });
  first.survivors[0].hands = [card('rifle', 'x')];
  first.result = 'won';
  const second = nextChapter(first, 9);
  assert.equal(second.campaign.chapter, 1);
  assert.equal(second.mission, CAMPAIGN[1]);
  assert.equal(second.difficulty, 'medium');
  assert.equal(second.survivors[0].backpack[0].key, 'rifle');
  assert.equal(second.survivors[0].xp, 0);
  first.result = 'lost';
  assert.equal(nextChapter(first, 9).campaign.chapter, 0);
});
