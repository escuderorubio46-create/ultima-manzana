import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, card, fixedRng } from './helpers.js';
import { applyAction, checkResult } from '../js/engine/game.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { WEAPONS, ITEMS, EQUIPMENT, MISSIONS } from '../js/engine/content.js';

const vera = s => s.survivors[0];
const use = (s, extra = {}) => applyAction(s, 'p1', { type: 'use', survivorId: 'vera', slot: 0, ...extra }, fixedRng([]));

test('los mapas cambian de trazado de una semilla a otra', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    const layouts = new Set();
    for (let seed = 1; seed <= 100; seed++) layouts.add(Object.values(generateBoard(difficulty, 'salida', createRng({ seed })).zones)
      .map(z => `${z.id}${z.kind[0]}`).sort().join());
    assert.ok(layouts.size > 25, `${difficulty}: ${layouts.size}`);
  }
});
test('el botiquín no se gasta si nadie está herido', () => {
  const s = stateWith({ map: '....' });
  vera(s).hands = [card('medkit')];
  assert.equal(use(s).ok, false);
});
test('cada misión genera sus objetivos', () => {
  for (const [id, m] of Object.entries(MISSIONS)) {
    for (let seed = 1; seed <= 30; seed++) {
      const b = generateBoard('easy', id, createRng({ seed }));
      assert.equal(Object.values(b.zones).filter(z => z.objective && z.objective !== 'crate').length, m.cards ? 2 : m.objective ? m.count : 0, `${id} ${seed}`);
    }
  }
  for (const id of ['antena', 'rescate', 'nidos', 'purga']) assert.ok(MISSIONS[id], id);
});
test('la purga se gana al abatir el cupo de zombis', () => {
  const s = stateWith({ map: '....', mission: 'purga' });
  s.kills = MISSIONS.purga.kills - 1;
  assert.equal(checkResult(s), null);
  vera(s).hands = [card('bat')];
  zombie(s, 'walker', '0,0');
  applyAction(s, 'p1', { type: 'melee', survivorId: 'vera', slot: 0 }, fixedRng([6]));
  assert.equal(s.result, 'won');
});
test('un nido no se quema con zombis delante', () => {
  const s = stateWith({ map: '....', mission: 'nidos' });
  s.board.zones['0,0'].objective = 'nest';
  zombie(s, 'walker', '0,0');
  assert.equal(applyAction(s, 'p1', { type: 'objective', survivorId: 'vera' }, fixedRng([])).ok, false);
});
