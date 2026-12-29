// Mejoras para quien juega.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, zombie, card, players } from './helpers.js';
import { wound } from '../js/engine/combat.js';
import { createState } from '../js/engine/state.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { applyAction } from '../js/engine/game.js';
import { nextTip } from '../js/ui/tips.js';
import { zombieRecap, playerStats, inviteLink, lastMoveText } from '../js/ui/recap.js';
import { keyAction } from '../js/ui/keys.js';
import { createHost } from '../js/net/host.js';
import { joinRoom } from '../js/net/guest.js';
import { network, memory, tick } from './net-fake.js';

const game = () => createState({ difficulty: 'easy', mission: 'salida', players: players(4), seed: 3, board: generateBoard('easy', 'salida', createRng({ seed: 3 })) });

test('consejos de primera partida: de uno en uno y sin repetir', () => {
  const s = game();
  const me = s.players[s.turn].id;
  const first = nextTip(s, me, []);
  assert.equal(first.key, 'move');
  assert.notEqual(nextTip(s, me, ['move'])?.key, 'move');
  assert.equal(nextTip(s, me, ['off']), null);
  s.zombies.push({ id: 'z9', type: 'walker', zone: s.survivors.find(v => v.ownerId === me).zone });
  assert.equal(nextTip(s, me, ['move']).key, 'stuck');
});
test('resumen del último turno zombi', () => {
  const log = [
    { who: 'Partida', text: 'Turno de los zombis.' }, { who: 'Zombis', text: 'viejo' }, { who: 'Partida', text: 'Comienza la ronda 2.' },
    { who: 'Partida', text: 'Turno de los zombis.' }, { who: 'Zombis', text: 'Avanzan 2.' }, { who: 'Aparición', text: 'A1: 1.' },
    { who: 'Partida', text: 'Comienza la ronda 3.' }, { who: 'Ana', text: 'mueve' },
  ];
  assert.deepEqual(zombieRecap(log).map(e => e.text), ['Avanzan 2.', 'A1: 1.']);
  assert.deepEqual(zombieRecap([]), []);
});
test('estadísticas por jugador y heridas acumuladas aunque se curen', () => {
  const s = game();
  const [a, b] = s.survivors.filter(v => v.ownerId === 'p1');
  s.stats[a.id].kills = 2; s.stats[b.id].kills = 1;
  wound(s, a); a.wounds = 0;
  const row = playerStats(s).find(r => r.id === 'p1');
  assert.equal(row.kills, 3);
  assert.equal(row.wounds, 1);
  assert.equal(row.boxes, 0);
});
test('el enlace de invitación lleva el código', () => {
  assert.equal(inviteLink('https://x.io/juego/?v=1#a', 'ABCDE'), 'https://x.io/juego/?sala=ABCDE');
  assert.equal(inviteLink('http://localhost:8137/?local=1&sala=ZZZZZ', 'ABCDE'), 'http://localhost:8137/?local=1&sala=ABCDE');
});
test('texto de la última jugada para el mapa', () => {
  assert.equal(lastMoveText({ who: 'vera', type: 'ranged' }), 'Vera dispara');
  assert.equal(lastMoveText({ who: 'vera', type: 'loquesea' }), 'Vera');
});
test('tecla Z para deshacer', () => {
  assert.equal(keyAction({ key: 'z', target: { tagName: 'DIV' } }), 'undo');
});
test('deshacer un movimiento, solo quien lo hizo y solo justo después', async () => {
  const peerFactory = network();
  let view;
  const host = createHost({ peerFactory, storage: memory(), name: 'Ana', onState: v => { view = v; }, probeMs: 10 });
  for (let i = 1; i < 4; i++) { joinRoom({ peerFactory, code: host.code, name: `J${i}`, onState() {}, onError() {} }); await tick(); }
  // Se busca un reparto en el que empiece el anfitrión.
  for (let seed = 1; seed < 80; seed++) { host.start({ difficulty: 'easy', mission: 'salida', seed }); await tick(); if (view.state.turn === 0) break; }
  const state = () => view.state;
  const me = state().survivors.find(v => v.ownerId === 'p1');
  const from = me.zone;
  const to = state().board.edges.filter(e => !e.door && (e.a === from || e.b === from)).map(e => (e.a === from ? e.b : e.a))[0];
  assert.equal(host.act({ type: 'undo' }).ok, false);
  assert.ok(host.act({ type: 'move', survivorId: me.id, path: [to] }).ok);
  assert.equal(state().undo, 'p1');
  assert.equal(state().lastAct.who, me.id);
  assert.ok(host.act({ type: 'undo' }).ok);
  const back = state().survivors.find(v => v.id === me.id);
  assert.equal(back.zone, from);
  assert.equal(back.actionsLeft, 3);
  assert.equal(state().undo, undefined);
  assert.ok(host.act({ type: 'move', survivorId: me.id, path: [to] }).ok);
  assert.ok(host.act({ type: 'noise', survivorId: me.id }).ok);
  assert.equal(state().undo, undefined);
  assert.equal(host.act({ type: 'undo' }).ok, false);
});
test('la última jugada no guarda lo que mande el cliente y se borra al cambiar de ronda', () => {
  const s = game();
  const rng = createRng({ seed: 1 });
  const turn = () => { const id = s.players[s.turn].id; return [id, s.survivors.find(v => v.ownerId === id && !v.done)]; };
  const [p, me] = turn();
  assert.ok(applyAction(s, p, { type: 'noise', survivorId: me.id, zone: { toString: null } }, rng).ok);
  assert.equal(s.lastAct.zone, me.zone);
  assert.ok(applyAction(s, p, { type: 'noise', survivorId: me.id, zone: 'constructor' }, rng).ok);
  assert.equal(s.lastAct.zone, me.zone);
  for (let i = 0; i < 40 && s.round === 1; i++) {
    if (s.pending) { applyAction(s, s.players[s.first].id, { type: 'resolve', choice: s.pending.options[0] }, rng); continue; }
    const [id, next] = turn();
    applyAction(s, id, { type: 'pass', survivorId: next.id }, rng);
  }
  assert.equal(s.round, 2);
  assert.ok(!s.lastAct);
});
