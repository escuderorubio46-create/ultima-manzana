import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, card, fixedRng } from './helpers.js';
import { applyAction, deciderId } from '../js/engine/game.js';
import { gainXp } from '../js/engine/survivor.js';
import { skillOptions } from '../js/engine/spawn.js';
import { SURVIVORS } from '../js/engine/content.js';
import { createState } from '../js/engine/state.js';
import { boardFrom, players } from './helpers.js';

const get = (s, id) => s.survivors.find(v => v.id === id);
const act = (s, p, action) => applyAction(s, p, action, fixedRng());

test('los diez supervivientes eligen entre tres habilidades rojas', () => {
  for (const def of SURVIVORS) {
    const board = boardFrom('....');
    board.zones['0,0'].start = true;
    const team = [def.id, ...SURVIVORS.filter(d => d.id !== def.id).slice(0, 5).map(d => d.id)];
    const s = createState({ difficulty: 'easy', mission: 'salida', players: players(6), seed: 1, board, team });
    gainXp(s, def.id, 43);
    get(s, def.id).skills.push(def.orange[0]);
    assert.equal(skillOptions(s, { survivorId: def.id, level: 'red' }).length, 3, def.id);
  }
});

test('buscar como última acción sin cartas sobrantes pasa el turno', () => {
  const s = stateWith({ map: 'aaaa' });
  const vera = get(s, 'vera');
  vera.actionsLeft = 1;
  vera.used.freeMove = true;
  assert.ok(act(s, 'p1', { type: 'search', survivorId: 'vera' }).ok);
  assert.equal(get(s, 'vera').done, true);
});

test('un movimiento gratis que no se puede usar no deja el turno abierto', () => {
  const s = stateWith({ map: '....' });
  zombie(s, 'walker', '0,0');
  get(s, 'vera').actionsLeft = 1;
  assert.ok(act(s, 'p1', { type: 'noise', survivorId: 'vera' }).ok);
  assert.equal(get(s, 'vera').done, true);
});

test('con cartas por decidir no se puede hacer otra cosa', () => {
  const s = stateWith({ map: 'aaaa' });
  const vera = get(s, 'vera');
  vera.found = [{ id: 'c999', key: 'rifle' }];
  vera.freeReorg = true;
  assert.equal(act(s, 'p1', { type: 'noise', survivorId: 'vera' }).ok, false);
  assert.equal(get(s, 'vera').found.length, 1);
  assert.ok(act(s, 'p1', { type: 'pass', survivorId: 'vera' }).ok);
});

test('si quien debe elegir habilidad está desconectado, decide otro jugador conectado', () => {
  const s = stateWith({ map: '....' });
  s.pending = { kind: 'skill', options: ['tough'], count: 1, ctx: { survivorId: 'bruno', level: 'orange' } };
  s.players[1].connected = false;
  assert.ok(s.players.find(p => p.id === deciderId(s)).connected);
});
