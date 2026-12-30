// Las armas propias y el coche no hacen daño al equipo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, card, zombie, fixedRng } from './helpers.js';
import { applyAction } from '../js/engine/game.js';

const act = (s, a, dice = []) => applyAction(s, 'p1', { survivorId: 'vera', ...a }, fixedRng(dice));
const healthy = s => s.survivors.every(v => !v.wounds) && s.pending === null && !s.result;

test('fallar un disparo no hiere a compañeros ni acompañantes', () => {
  const s = stateWith({ map: '....' });
  s.survivors[1].zone = s.survivors[2].zone = '1,0';
  s.companions = [{ id: 'gael', leader: 'bruno' }];
  s.survivors[0].hands = [card('shotgun')];
  zombie(s, 'walker', '1,0');
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [1, 1]).ok);
  assert.ok(healthy(s));
});

test('el cóctel arrasa los zombis y deja en pie a los supervivientes', () => {
  const s = stateWith({ map: '....' });
  s.survivors[1].zone = '1,0';
  s.companions = [{ id: 'gael', leader: 'bruno' }];
  s.survivors[0].hands = [card('molotov')];
  zombie(s, 'walker', '1,0');
  assert.ok(act(s, { type: 'molotov', zone: '1,0' }).ok);
  assert.equal(s.zombies.length, 0);
  assert.ok(healthy(s));
});
