import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie } from './helpers.js';
import { ABOMINATIONS, SPAWN_DECK } from '../js/engine/content.js';
import { spawnBuilding } from '../js/engine/spawn.js';

const get = (s, id) => s.survivors.find(v => v.id === id);
function giant(s, variant, zone = '0,0') { zombie(s, 'colossus', zone); s.zombies.at(-1).variant = variant; }

test('hay cuatro colosos distintos', () => {
  assert.deepEqual(Object.keys(ABOMINATIONS), ['mole', 'armored', 'howler', 'toxic']);
});
test('el coloso que aparece recibe una variante al azar', () => {
  const s = stateWith({ map: '.a', nPlayers: 4 });
  s.board.zones['1,0'].dark = true;
  s.difficulty = 'hard';
  s.decks.spawn = [SPAWN_DECK.find(c => c.kind === 'colossus').id];
  spawnBuilding(s, 'a', { d6: () => 1, next: () => 0.99, shuffle: a => a });
  assert.equal(s.zombies[0].variant, 'toxic');
});
