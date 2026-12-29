import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, card, fixedRng } from './helpers.js';
import { applyAction } from '../js/engine/game.js';
import { queueStreetSpawns, continueSpawn } from '../js/engine/spawn.js';
import { EQUIPMENT, ITEMS, SPAWN_DECK, cardName } from '../js/engine/content.js';
import { news } from '../js/ui/fx.js';

const vera = s => s.survivors[0];
const act = (s, a, rolls = []) => applyAction(s, 'p1', { survivorId: 'vera', ...a }, fixedRng(rolls));

test('cada carta de aparición y cada hallazgo se enseñan a la mesa', () => {
  const s = stateWith({ map: '.aa' });
  s.board.zones['0,0'].spawn = 1;
  s.decks.spawn = [0];
  const before = structuredClone(s);
  queueStreetSpawns(s);
  continueSpawn(s, fixedRng([]));
  const [shown] = news(before, s, 'p1').cards;
  assert.equal(shown.kind, 'spawn');
  assert.equal(shown.zone, '0,0');
  assert.equal(shown.card, SPAWN_DECK[0].id);
  assert.equal(shown.level, 'blue');
  const t = stateWith({ map: 'aa' });
  t.decks.equipment = [card('rifle')];
  const prev = structuredClone(t);
  assert.ok(act(t, { type: 'search' }).ok);
  assert.deepEqual(news(prev, t, 'p2').cards.map(c => [c.kind, c.key, c.who]), [['find', 'rifle', 'Vera']]);
});
test('Parejas: al encontrar un arma dual se toma la segunda copia del mazo', () => {
  const s = stateWith({ map: 'aa' });
  vera(s).hands = [];
  vera(s).skills.push('matched');
  s.decks.equipment = [card('knives', 'k1'), card('bat', 'b'), card('knives', 'k2')];
  assert.ok(act(s, { type: 'search' }).ok);
  assert.equal(vera(s).hands.filter(c => c.key === 'knives').length, 2);
});
test('sin miniaturas de corredor, los que quedan se activan dos veces', () => {
  const s = stateWith({ map: '....' });
  for (let i = 0; i < 16; i++) zombie(s, 'runner', '3,0');
  s.board.zones['3,0'].spawn = 1;
  s.survivors.forEach(v => { v.xp = 7; });
  s.decks.spawn = [SPAWN_DECK.find(c => c.kind === 'spawn' && c.type === 'runner' && c.n.yellow).id];
  queueStreetSpawns(s);
  continueSpawn(s, fixedRng([]));
  assert.equal(s.zombies[0].zone, '1,0');
});
test('toda carta del mazo de equipo tiene nombre', () => {
  for (const key of Object.keys(EQUIPMENT)) assert.ok(cardName(key), key);
});
