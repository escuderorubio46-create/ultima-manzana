// Niños y modos opcionales del reglamento.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, card, zombie, fixedRng, boardFrom, players } from './helpers.js';
import { applyAction } from '../js/engine/game.js';
import { createState } from '../js/engine/state.js';
import { gainXp } from '../js/engine/survivor.js';
import { spawnBuilding } from '../js/engine/spawn.js';
import { SURVIVORS, SPAWN_DECK, maxWounds } from '../js/engine/content.js';

const vera = s => s.survivors[0];
const make = (options, team) => {
  const board = boardFrom('....');
  board.zones['0,0'].start = true;
  return createState({ difficulty: 'easy', mission: 'salida', players: players(4), seed: 1, board, options, ...(team ? { team } : {}) });
};

test('hay niños: 2 heridas los eliminan', () => {
  const kids = SURVIVORS.filter(s => s.kid);
  assert.equal(kids.length, 2);
  assert.deepEqual(kids.map(k => maxWounds(k.id)), [2, 2]);
  assert.equal(maxWounds('vera'), 3);
  const s = make({}, [kids[0].id, 'vera', 'bruno', 'nadia', 'teo', 'lola']);
  s.survivors[0].wounds = 2;
  Object.assign(s, { first: 0, turn: 0 });
  assert.ok(applyAction(s, 'p1', { type: 'noise', survivorId: kids[0].id }, fixedRng([])).ok);
  assert.equal(s.result, 'lost');
});
test('los niños se escabullen una vez por turno', () => {
  const kid = SURVIVORS.find(s => s.kid).id;
  const s = make({}, [kid, 'vera', 'bruno', 'nadia', 'teo', 'lola']);
  Object.assign(s, { first: 0, turn: 0 });
  zombie(s, 'walker', '0,0'); zombie(s, 'walker', '0,0');
  assert.ok(applyAction(s, 'p1', { type: 'move', survivorId: kid, path: ['1,0'] }, fixedRng([])).ok);
  assert.equal(s.survivors[0].actionsLeft, 2);
});
test('Ultrarrojo: pasado el rojo se vuelven a ganar habilidades', () => {
  const s = make({ ultrared: true });
  vera(s).xp = 43 + 18;
  gainXp(s, 'vera', 1);
  assert.deepEqual(s.skillQueue, [{ survivorId: 'vera', level: 'orange' }]);
  const t = make({});
  vera(t).xp = 43 + 18;
  gainXp(t, 'vera', 1);
  assert.equal(t.skillQueue.length, 0);
});
test('festival de colosos: puede haber varios, distintos', () => {
  const s = stateWith({ map: '.a', nPlayers: 4 });
  s.options = { fest: true };
  s.board.zones['1,0'].dark = true;
  s.difficulty = 'hard';
  const id = SPAWN_DECK.find(c => c.kind === 'colossus').id;
  for (let i = 0; i < 2; i++) { s.decks.spawn = [id]; spawnBuilding(s, 'a', fixedRng([])); }
  const giants = s.zombies.filter(z => z.type === 'colossus');
  assert.equal(giants.length, 2);
  assert.notEqual(giants[0].variant, giants[1].variant);
});
test('cartas de zombis suaves o duras, siempre con las activaciones extra', () => {
  const total = id => Object.values(SPAWN_DECK[id].n).reduce((a, b) => a + b);
  const mean = ids => ids.reduce((a, i) => a + total(i), 0) / ids.length;
  const easy = make({ cards: 'soft' }).decks.spawn, hard = make({ cards: 'hard' }).decks.spawn;
  assert.equal(make({}).decks.spawn.length, 40);
  assert.ok(mean(easy) < mean(hard));
  for (const deck of [easy, hard]) assert.equal(deck.filter(i => SPAWN_DECK[i].kind === 'extra').length, 4);
});
