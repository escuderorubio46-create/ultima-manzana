// Lo que se anuncia al buscar es lo que el superviviente se queda.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, card, fixedRng } from './helpers.js';
import { applyAction } from '../js/engine/game.js';

test('el coche de policía solo anuncia el arma que te llevas, no las cartas que descarta', () => {
  const s = stateWith({ map: '....' });
  s.cars = [{ id: 'car0', type: 'police', zone: '0,0', riders: [] }];
  s.decks.equipment = [card('pistol', 'p'), card('food', 'f'), card('ammo', 'a')];
 
  s.survivors[0].hands = [];
  const r = applyAction(s, 'p1', { type: 'search', survivorId: 'vera' }, fixedRng([]));
  assert.ok(r.ok, r.error);
  assert.deepEqual(s.survivors[0].hands.map(c => c.key), ['pistol']);
  assert.deepEqual(s.shown.filter(c => c.kind === 'find').map(c => c.key), ['pistol']);
  assert.match(s.log.at(-1).text, /encuentra: [^,]+\.$/);
});
