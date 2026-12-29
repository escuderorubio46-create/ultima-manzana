// Mazo original, balas de sobra, recarga, cajas de armas, repetir tirada y fuego amigo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith, card, zombie, fixedRng } from './helpers.js';
import { applyAction, settle } from '../js/engine/game.js';
import { EQUIPMENT, EPIC, EPIC_DECK, WEAPONS } from '../js/engine/content.js';

const vera = s => s.survivors[0];
const act = (s, a, dice = []) => applyAction(s, 'p1', { survivorId: 'vera', ...a }, fixedRng(dice));
const resolve = (s, choice, dice = []) => applyAction(s, 'p1', { type: 'resolve', choice }, fixedRng(dice));

test('45 cartas de equipo con las proporciones del original', () => {
  assert.deepEqual(EQUIPMENT, { aaahh: 4, food: 6, chainsaw: 2, crowbar: 1, axe: 1, flashlight: 2, katana: 2, knives: 2,
    machete: 4, molotov: 4, pistol: 1, ammo: 3, shells: 3, sawedoff: 4, shotgun: 2, rifle: 2, smg: 2 });
  assert.equal(Object.values(EQUIPMENT).reduce((a, b) => a + b), 45);
});
test('11 cartas de caja: 9 armas y 2 ¡Aaahh!; alguna mata abominaciones sin cóctel', () => {
  assert.equal(EPIC.length, 9);
  assert.equal(EPIC_DECK.length, 11);
  assert.ok(EPIC.some(k => WEAPONS[k].dmg >= 3));
  const s = stateWith({ map: '....' });
  assert.equal(s.decks.epic.length, 11);
  s.decks.epic = [card('mazo', 'e1')];
  s.board.zones['0,0'].objective = 'crate';
  assert.ok(act(s, { type: 'objective' }).ok);
  assert.equal(vera(s).hands[1].key, 'mazo');
});
test('el hacha mata en silencio y abre haciendo ruido', () => {
  const s = stateWith({ map: '.a' });
  vera(s).hands = [card('axe')];
  zombie(s, 'walker', '0,0');
  assert.ok(act(s, { type: 'melee', slot: 0 }, [6]).ok);
  assert.equal(s.noise['0,0'], undefined);
  assert.ok(act(s, { type: 'door', zone: '1,0' }).ok);
  assert.equal(s.noise['0,0'], 1);
});
test('balas de sobra: desde la mochila, deja repetir la tirada', () => {
  const s = stateWith({ map: '....' });
  vera(s).hands = [card('pistol')];
  vera(s).backpack = [card('ammo')];
  zombie(s, 'walker', '1,0');
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [1]).ok);
  assert.equal(s.pending.kind, 'reroll');
  assert.equal(s.zombies.length, 1);
  assert.ok(resolve(s, 'reroll', [6]).ok);
  assert.equal(s.zombies.length, 0);
  assert.equal(s.pending, null);
});
test('los cartuchos no sirven a la pistola; quedarse la tirada la aplica', () => {
  const s = stateWith({ map: '....' });
  vera(s).hands = [card('pistol')];
  vera(s).backpack = [card('shells')];
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [1]).ok);
  assert.equal(s.pending, null);
  vera(s).skills.push('lucky');
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [1]).ok);
  assert.ok(resolve(s, 'keep').ok);
  assert.equal(s.pending, null);
});
test('con dos compañeros en la zona, el jugador reparte el fuego amigo', () => {
  const s = stateWith({ map: '....' });
  s.survivors[1].zone = s.survivors[2].zone = '1,0';
  vera(s).hands = [card('shotgun')];
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [1, 1]).ok);
  assert.equal(s.pending.kind, 'friendly');
  assert.ok(resolve(s, 'bruno').ok);
  assert.ok(resolve(s, 'nadia').ok);
  assert.equal(s.survivors[1].wounds, 2);
  assert.equal(s.survivors[2].wounds, 2);
  assert.equal(s.pending, null);
});
test('la recortada se descarga al disparar; recargar cuesta 1 acción y al final de ronda es gratis', () => {
  const s = stateWith({ map: '....' });
  vera(s).hands = [card('sawedoff', 'a'), card('sawedoff', 'b')];
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [6, 6, 6, 6]).ok);
  assert.equal(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [6, 6, 6, 6]).ok, false);
  assert.ok(act(s, { type: 'reload' }).ok);
  assert.ok(vera(s).hands.every(c => !c.spent));
  assert.equal(vera(s).actionsLeft, 1);
});
test('el rifle de precisión deja elegir blanco y no hiere a compañeros', () => {
  const s = stateWith({ map: '....' });
  s.survivors[1].zone = '1,0';
  vera(s).hands = [card('rifle')];
  assert.ok(act(s, { type: 'ranged', slot: 0, zone: '1,0' }, [1]).ok);
  assert.equal(s.survivors[1].wounds, 0);
});
test('la caja de armas puede traer un ¡Aaahh!', () => {
  const s = stateWith({ map: '....' });
  s.decks.epic = [card('aaahh', 'e1')];
  s.board.zones['0,0'].objective = 'crate';
  assert.ok(act(s, { type: 'objective' }).ok);
  assert.equal(s.zombies.length, 1);
  assert.equal(vera(s).hands.length, 1);
  settle(s, fixedRng([]));
});
