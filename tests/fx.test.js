import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, card, fixedRng } from './helpers.js';
import { applyAction } from '../js/engine/game.js';
import { news } from '../js/ui/fx.js';

test('un ataque deja la tirada a la vista de todos', () => {
  const s = stateWith({ map: '....' });
  s.survivors[0].hands = [card('bat')];
  zombie(s, 'walker', '0,0');
  const before = structuredClone(s);
  assert.ok(applyAction(s, 'p1', { type: 'melee', survivorId: 'vera', slot: 0 }, fixedRng([5])).ok);
  const n = news(before, s, 'p2');
  assert.deepEqual(n.roll.rolls, [5]);
  assert.equal(n.roll.who, 'Vera');
  assert.equal(n.roll.killed.length, 1);
});
test('avisa del turno, de las heridas y de lo que hacen los zombis', () => {
  const s = stateWith({ map: '....' });
  const before = structuredClone(s);
  s.turn = 1;
  s.survivors[1].wounds = 1;
  s.log.push({ round: 1, who: 'Aparición', text: 'B1: 2 caminante(es).' }, { round: 1, who: 'J1', text: 'Vera hace ruido.' });
  const n = news(before, s, 'p2');
  assert.equal(n.turn, true);
  assert.deepEqual(n.hurt, ['Bruno']);
  assert.deepEqual(n.horde, ['B1: 2 caminante(es).']);
  assert.equal(news(null, s, 'p2').horde.length, 0);
});
