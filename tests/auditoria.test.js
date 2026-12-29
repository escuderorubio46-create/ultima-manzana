// Fallos que encontró el crítico al jugar una partida contra el reglamento.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, fixedRng, card, zombie, players } from './helpers.js';
import { applyAction } from '../js/engine/game.js';
import { createState } from '../js/engine/state.js';
import { generateBoard } from '../js/engine/map.js';
import { createRng } from '../js/engine/rng.js';
import { createHost } from '../js/net/host.js';
import { network, memory } from './net-fake.js';
import { companionsOf } from '../js/engine/survivor.js';

const get = (s, id) => s.survivors.find(v => v.id === id);
const act = (s, a, dice = []) => applyAction(s, 'p1', { survivorId: 'vera', ...a }, fixedRng(dice));

test('buscar con la última acción deja reorganizar gratis antes de cerrar el turno', () => {
  const s = stateWith({ map: 'aaaa' });
  const vera = get(s, 'vera');
  Object.assign(vera, { actionsLeft: 1, used: { freeMove: true }, hands: [card('pistol', 'h1'), card('bat', 'h2')], backpack: [] });
  s.decks.equipment = [card('katana', 'k')];
  assert.ok(act(s, { type: 'search' }).ok);
  assert.equal(get(s, 'vera').done, false);
  assert.ok(act(s, { type: 'reorganize', hands: ['k', 'h2'], backpack: ['h1'] }).ok);
  assert.equal(get(s, 'vera').done, true);
});

const barricades = (seed = 3) => Object.assign(createState({ difficulty: 'medium', mission: 'barricadas', players: players(4), seed,
  board: generateBoard('medium', 'barricadas', createRng({ seed })) }), { first: 0, turn: 0 });

test('Barricadas: hay tantas puertas rotas como herramientas', () => {
  for (let seed = 1; seed <= 60; seed++) assert.equal(barricades(seed).board.edges.filter(e => e.broken).length, 2);
});

test('Barricadas: cada puerta gasta una herramienta que lleve quien tapia', () => {
  const s = barricades();
  const [first, second] = s.board.edges.filter(e => e.broken);
  const at = e => { const v = get(s, 'vera'); v.zone = s.board.zones[e.a].room ? e.b : e.a; Object.assign(v, { actionsLeft: 3, done: false });
    return { type: 'barricade', zone: v.zone === e.a ? e.b : e.a }; };
  s.collected = 2;
  get(s, 'bruno').tools = 1;
  assert.equal(act(s, at(first)).ok, false);
  get(s, 'vera').tools = 1;
  assert.ok(act(s, at(first)).ok);
  assert.equal(get(s, 'vera').tools, 0);
  assert.equal(act(s, at(second)).ok, false);
});

test('las herramientas se cogen y se pasan a un compañero', () => {
  const s = barricades();
  const box = Object.values(s.board.zones).find(z => z.objective === 'tools');
  const vera = get(s, 'vera'), bruno = get(s, 'bruno');
  vera.zone = bruno.zone = box.id;
  assert.ok(act(s, { type: 'objective' }).ok);
  assert.equal(get(s, 'vera').tools, 1);
  assert.ok(act(s, { type: 'trade', otherId: 'bruno', give: ['t:1'], take: [] }).ok);
  assert.equal(get(s, 'vera').tools, 0);
  assert.equal(get(s, 'bruno').tools, 1);
  assert.equal(act(s, { type: 'trade', otherId: 'bruno', give: [], take: ['t:2'] }).ok, false);
});

// Coche en la calle con Vera al volante; dos peatones y un caminante dos zonas más allá.
function car() {
  const s = stateWith({ map: '....' });
  s.cars = [{ id: 'car0', type: 'police', zone: '0,0', riders: ['vera'] }];
  get(s, 'vera').zone = '0,0';
  for (const id of ['bruno', 'nadia']) get(s, id).zone = '2,0';
  zombie(s, 'walker', '2,0');
  return s;
}

test('atropello: los jugadores deciden a quién alcanza cada fallo', () => {
  const s = car();
  assert.ok(act(s, { type: 'drive', path: ['1,0', '2,0'] }, [6, 1, 1]).ok);
  assert.equal(s.pending.kind, 'friendly');
  assert.equal(s.pending.count, 2);
  assert.deepEqual(s.pending.options, ['bruno', 'nadia']);
  assert.ok(applyAction(s, 'p1', { type: 'resolve', choice: 'nadia' }, fixedRng([])).ok);
  assert.equal(get(s, 'nadia').wounds, 2);
  assert.equal(get(s, 'bruno').wounds, 0);
});

test('atropello: el acompañante de un peatón también puede recibirlo', () => {
  const s = car();
  get(s, 'nadia').zone = '3,0';
  s.companions = [{ id: 'gael', leader: 'bruno' }];
  assert.equal(companionsOf(s, 'bruno').length, 1);
  assert.ok(act(s, { type: 'drive', path: ['1,0', '2,0'] }, [6, 1, 1]).ok);
  assert.deepEqual(s.pending.options, ['bruno', 'c:gael']);
});

test('las zonas oscuras no penalizan salvo que se elija la opción', () => {
  for (const [dark, hits] of [[undefined, 1], [true, 0]]) {
    const s = stateWith({ map: '..' });
    s.options = { dark };
    s.board.zones['1,0'].dark = true;
    Object.assign(get(s, 'vera'), { hands: [card('pistol')], zone: '0,0', skills: [] });
    zombie(s, 'walker', '1,0');
    assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [5]).ok);
    assert.equal(s.kills, hits, `dark=${dark}`);
  }
});

test('la tirada dice qué número hacía falta', () => {
  const s = stateWith({ map: '..' });
  Object.assign(get(s, 'vera'), { hands: [card('pistol')], zone: '0,0', skills: [] });
  zombie(s, 'walker', '1,0');
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [3]).ok);
  assert.equal(s.lastRoll.need, 4);
});

test('una sola persona puede crear sala, empezar y completar una ronda', () => {
  const host = createHost({ peerFactory: network(), storage: memory(), name: 'Sola', onState() {} });
  assert.ok(host.start({ difficulty: 'easy', mission: 'salida', seed: 2 }).ok);
  for (const id of ['vera', 'bruno', 'nadia', 'teo', 'lola', 'iker']) assert.ok(host.act({ type: 'pass', survivorId: id }).ok, id);
});

test('no se pueden duplicar herramientas escribiendo la misma ficha de dos formas', () => {
  for (const give of [['t:1', 't:01'], ['t:1', 't:1.0'], ['t:1', 't: 1']]) {
    const s = barricades();
    const vera = get(s, 'vera');
    get(s, 'bruno').zone = vera.zone;
    vera.tools = 1;
    assert.equal(act(s, { type: 'trade', otherId: 'bruno', give, take: [] }).ok, false, give.join(' '));
    assert.equal(get(s, 'vera').tools, 1);
  }
});
