import { backSlots } from '../engine/survivor.js';
import { WEAPONS } from '../engine/content.js';

// Dónde quedará cada carta: la elección del jugador o el sitio que ya ocupa.
export function placements(me, choices) {
  const at = (cards, place) => cards.map(c => [c.id, choices[c.id] || place]);
  return Object.fromEntries([...at(me.hands, 'hands'), ...at(me.backpack, 'backpack'), ...at(me.found, 'drop')]);
}

// null si no cabe.
export function toReorganize(me, choices) {
  const plan = Object.entries(placements(me, choices));
  const pick = place => plan.filter(([, p]) => p === place).map(([id]) => id);
  const hands = pick('hands'), backpack = pick('backpack');
  return hands.length <= 2 && backpack.length <= backSlots(me) ? { hands, backpack } : null;
}

export const meleeNeedsAim = (state, me) => me.hands.some(c => WEAPONS[c.key]?.max === 0)
  && state.zombies.some(z => z.zone === me.zone);

// La carta entra en la mano por otra: la que sale ocupa su sitio. Si venía de la búsqueda, va a la mochila, y si no cabe, se tira.
export function swapIn(me, choices, id, outId) {
  const from = placements(me, choices)[id];
  const next = { ...choices, [id]: 'hands' };
  const back = Object.values({ ...placements(me, next), [outId]: 'drop' }).filter(p => p === 'backpack').length;
  next[outId] = from === 'drop' ? (back < backSlots(me) ? 'backpack' : 'drop') : from;
  return next;
}

// Texto del botón que confirma, con su coste; null si no quedan acciones para hacerlo.
export function saveLabel(me, choices) {
  const plan = placements(me, choices);
  const stays = (cards, place) => cards.every(c => plan[c.id] === place || plan[c.id] === 'drop');
  const onlyDrops = !me.found.length && stays(me.hands, 'hands') && stays(me.backpack, 'backpack');
  const equips = [...me.backpack, ...me.found].some(c => plan[c.id] === 'hands');
  if (onlyDrops) return 'Tirar (gratis)';
  if (!me.freeReorg && me.actionsLeft < 1) return null;
  return `${equips ? 'Equipar' : 'Guardar cambios'} (${me.freeReorg ? 'gratis' : '1 acción'})`;
}
