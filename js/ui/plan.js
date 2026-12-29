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
