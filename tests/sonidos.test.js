import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, card } from './helpers.js';
import { openDoor } from '../js/engine/survivor.js';
import { rollSound, news, SAMPLES } from '../js/ui/fx.js';
import { existsSync } from 'node:fs';

test('cada ataque tiene su sonido', () => {
  const of = (weapon, ranged = false) => rollSound({ weapon, ranged });
  assert.equal(of('Coche'), 'atropello');
  assert.equal(of('Pistola', true), 'disparo');
  assert.equal(of('Rifle de precisión', true), 'francotirador');
  assert.equal(of('Recortada', true), 'escopetazo');
  assert.equal(of('Escopeta', true), 'escopetazo');
  assert.equal(of('Motosierra'), 'sierra');
  assert.equal(of('Hacha'), 'golpe');
  assert.equal(of('Ataque'), 'golpe');
});

test('avisa de cómo se ha abierto la puerta', () => {
  const s = stateWith({ map: 'r.' });
  const before = structuredClone(s);
  assert.equal(news(before, s, 'p1').door, null);
  Object.assign(s.board.edges.find(e => e.door), { open: true, how: 'hacha' });
  assert.equal(news(before, s, 'p1').door, 'hacha');
});

test('cada herramienta deja su marca en la puerta', () => {
  for (const [keys, how] of [[['crowbar'], 'palanca'], [['axe'], 'hacha'], [['axe', 'crowbar'], 'palanca'], [['chainsaw'], 'sierra'], [['lockpick'], 'ganzua']]) {
    const s = stateWith({ map: 'R.' });
    const edge = s.board.edges.find(e => e.a === '0,0' || e.b === '0,0');
    Object.assign(edge, { door: true, open: false });
    s.survivors[0].hands = keys.map(card);
    assert.ok(openDoor(s, 'vera', '1,0').ok);
    assert.equal(edge.how, how);
  }
});

test('las grabaciones existen y solo suena su parte útil', () => {
  for (const [name, { file, cuts }] of Object.entries(SAMPLES)) {
    assert.ok(existsSync(new URL(`../snd/${file}.mp3`, import.meta.url)), file);
    assert.ok(cuts.reduce((total, [, length]) => total + length, 0) <= 3.1, name);
  }
});
