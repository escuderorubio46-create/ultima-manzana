// Lo que se va a tirar, para hablarlo antes de atacar. No cambia ninguna regla.
import { WEAPONS } from '../engine/content.js';
import { hasSkill, hasItem, zombiesIn } from '../engine/survivor.js';

export function odds(state, survivorId, slot, zone) {
  const s = state.survivors.find(v => v.id === survivorId);
  const card = s.hands[slot], weapon = WEAPONS[card.key];
  const ranged = weapon.max > 0;
  const other = s.hands[1 - slot];
  const dual = other?.key === card.key && !other.spent
    && (weapon.dual || hasSkill(s, 'ambidextrous') || hasSkill(s, ranged ? 'gunslinger' : 'swordmaster'));
  const swarm = hasSkill(s, ranged ? 'fullAuto' : 'barbarian') && (zone || !ranged) ? zombiesIn(state, zone || s.zone).length : 0;
  const dice = (Math.max(weapon.dice, swarm) + (hasSkill(s, ranged ? 'diceRanged' : 'diceMelee') ? 1 : 0)) * (dual ? 2 : 1);
  const plus = hasSkill(s, ranged ? 'plusRanged' : 'plusMelee') ? 1 : 0;
  const dark = ranged && zone && state.options?.dark !== false && state.board.zones[zone].dark && !hasItem(s, 'flashlight');
  const acc = dark ? 6 - plus : Math.max(2, weapon.acc - plus);
  const base = !ranged && hasSkill(s, 'superStrength') ? Math.max(3, weapon.dmg) : weapon.dmg;
  const dmg = base + (!ranged && hasSkill(s, 'damageMelee') ? 1 : 0);
  return { dice, acc, dmg, average: Math.round(dice * (7 - acc) / 6 * 10) / 10 };
}
export const oddsText = o => `${o.dice} dado(s) a ${o.acc}+ · ~${String(o.average).replace('.', ',')} aciertos · daño ${o.dmg}${o.dmg < 2 ? ' (no tumba gordos)' : o.dmg < 3 ? ' (no tumba colosos)' : ''}`;
