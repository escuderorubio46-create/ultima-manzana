import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardFrom } from './helpers.js';
import { visibleZones } from '../js/engine/vision.js';

const open = b => { b.edges.forEach(e => { e.open = true; }); return b; };

test('calle en línea recta, no en diagonal', () => {
  const v = visibleZones(boardFrom('....\n....'), '0,0');
  assert.equal(v.get('3,0'), 3);
  assert.equal(v.get('0,1'), 1);
  assert.equal(v.has('1,1'), false);
});
test('puerta cerrada corta y abierta deja ver solo 1 zona dentro', () => {
  const b = boardFrom('..aaa');
  assert.equal(visibleZones(b, '0,0').has('2,0'), false);
  const v = visibleZones(open(b), '0,0');
  assert.equal(v.get('2,0'), 2);
  assert.equal(v.has('3,0'), false);
});
test('desde edificio alcanza solo 1 zona', () => {
  const v = visibleZones(boardFrom('aaaa'), '0,0');
  assert.equal(v.get('1,0'), 1);
  assert.equal(v.has('2,0'), false);
});
test('zona oscura solo a alcance 0 o 1', () => {
  assert.equal(visibleZones(open(boardFrom('.A')), '0,0').has('1,0'), true);
  assert.equal(visibleZones(open(boardFrom('..A')), '0,0').has('2,0'), false);
});
