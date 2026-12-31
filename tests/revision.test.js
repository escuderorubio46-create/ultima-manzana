import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../js/net/host.js';
import { joinRoom } from '../js/net/guest.js';
import { nextChapter } from '../js/engine/campaign.js';
import { reorganize } from '../js/engine/survivor.js';
import { stateWith, card } from './helpers.js';
import { network, memory, tick } from './net-fake.js';

const won = hands => {
  const s = stateWith();
  Object.assign(s, { campaign: { chapter: 0 }, result: 'won' });
  s.survivors[0].hands = hands;
  return nextChapter(s, 9);
};

test('el arma heredada en campaña no entra en el mazo al tirarla', () => {
  const next = won([card('pistol', 's0')]);
  const v = next.survivors[0];
  assert.ok(reorganize(next, v.id, { hands: v.hands.map(c => c.id), backpack: [] }).ok);
  assert.deepEqual(next.decks.equipmentDiscard, []);
});

test('la campaña hereda el arma aunque no esté en la primera mano', () => {
  const next = won([card('medkit', 'c1'), card('katana', 'c2')]);
  assert.deepEqual(next.survivors[0].backpack.map(c => c.key), ['katana']);
});

test('sin ningún arma no se hereda nada', () => {
  assert.deepEqual(won([card('medkit', 'c1')]).survivors[0].backpack, []);
});

test('una marca en una zona que no existe no se reenvía', async () => {
  const peerFactory = network(), seen = [];
  const host = createHost({ peerFactory, storage: memory(), name: 'Ana', onState() {}, onMark: m => seen.push(m) });
  const guest = joinRoom({ peerFactory, code: host.code, name: 'Leo', onState() {}, onError() {} });
  await tick(); await tick();
  assert.ok(host.start({ difficulty: 'easy', mission: 'salida' }).ok);
  guest.mark('constructor');
  await tick();
  assert.deepEqual(seen, []);
  guest.leave();
});
