import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickSelected, movingId } from '../js/ui/select.js';

const sv = (id, ownerId, done = false) => ({ id, ownerId, done });
const game = survivors => ({ phase: 'players', result: null, turn: 1, first: 0, activeSurvivor: null,
  players: [{ id: 'a' }, { id: 'b' }], survivors });

test('fuera de tu turno ves la ficha de quien actúa, y puedes volver a la tuya', () => {
  const state = game([sv('vera', 'a', true), sv('omar', 'b'), sv('sara', 'a')]);
  const first = pickSelected(state, 'a', { selected: 'sara', turnOf: 'vera' });
  assert.deepEqual(first, { selected: 'omar', turnOf: 'omar', changed: true });
  // Si luego miras la tuya, no te la quita.
  assert.equal(pickSelected(state, 'a', { selected: 'sara', turnOf: 'omar' }).selected, 'sara');
});

test('en solitario se despliega a la izquierda el personaje elegido', () => {
  const state = { ...game([sv('vera', 'a'), sv('sara', 'a')]), turn: 0, players: [{ id: 'a' }] };
  assert.equal(movingId(state, 'sara'), 'sara');
  state.activeSurvivor = 'vera';
  assert.equal(movingId(state, 'sara'), 'vera');
});
