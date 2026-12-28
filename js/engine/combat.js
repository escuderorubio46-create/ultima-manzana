import { WEAPONS, ZOMBIES } from './content.js';
import { getSurvivor } from './state.js';
import { visibleZones } from './vision.js';
import { ok, fail, hasSkill, zombiesIn, addNoise, gainXp, carOf } from './survivor.js';
import { neighbors } from './map.js';

// El reglamento consultado no da estos valores: son propios.
export const CAR_ATTACK = { dice: 4, acc: 4, dmg: 2 };

export function wound(state, survivor, amount = 1) {
  survivor.wounds += amount;
  if (survivor.wounds >= 3) state.result = 'lost';
}

function prepare(state, id, slot, ranged) {
  const s = getSurvivor(state, id);
  const card = s.hands[slot];
  const weapon = card && WEAPONS[card.key];
  if (!weapon || (ranged ? weapon.max < 1 : weapon.max > 0)) return fail('Esa arma no sirve para este ataque.');
  if (s.actionsLeft < 1) return fail('No quedan acciones suficientes.');
  const other = s.hands[1 - slot];
  const dual = other?.key === card.key && (weapon.dual || hasSkill(s, 'matched'));
  const dice = weapon.dice * (dual ? 2 : 1) + (hasSkill(s, ranged ? 'diceRanged' : 'diceMelee') ? 1 : 0);
  const damage = weapon.dmg + (!ranged && hasSkill(s, 'damageMelee') ? 1 : 0);
  return ok({ s, weapon, dice, damage });
}

function roll(s, dice, accuracy, rng) {
  const throwDice = () => Array.from({ length: dice }, () => rng.d6());
  let rolls = throwDice();
  if (hasSkill(s, 'lucky') && !rolls.some(r => r >= accuracy)) rolls = throwDice();
  return { rolls, hits: rolls.filter(r => r >= accuracy).length };
}

function kill(state, s, targets, hits, damage, absorb = false) {
  const killed = [];
  for (const z of targets.slice(0, hits)) {
    if (damage < ZOMBIES[z.type].hp) { if (absorb) break; continue; }
    state.zombies.splice(state.zombies.indexOf(z), 1);
    killed.push(z.type);
    gainXp(state, s.id, ZOMBIES[z.type].xp);
  }
  return killed;
}

const byPriority = (a, b) => ZOMBIES[a.type].priority - ZOMBIES[b.type].priority;
const chosen = (list, ids) => [...[...new Set(Array.isArray(ids) ? ids : [])].map(i => list.find(z => z.id === i)).filter(Boolean),
  ...list.filter(z => !(Array.isArray(ids) && ids.includes(z.id)))];

export function melee(state, id, slot, targetIds = [], rng) {
  const p = prepare(state, id, slot, false);
  if (!p.ok) return p;
  const { s, weapon, dice, damage } = p;
  const inZone = zombiesIn(state, s.zone);
  if (!inZone.length) return fail('No hay zombis en tu zona.');
  s.actionsLeft--;
  if (weapon.noisy) addNoise(state, s.zone);
  // Sin elección expresa, primero los que el arma puede matar, los más peligrosos antes.
  const sorted = [...inZone].sort((a, b) => (ZOMBIES[a.type].hp > damage) - (ZOMBIES[b.type].hp > damage) || byPriority(a, b));
  const { rolls, hits } = roll(s, dice, weapon.acc, rng);
  return ok({ rolls, hits, killed: kill(state, s, chosen(sorted, targetIds), hits, damage), friendly: [] });
}

export function ranged(state, id, slot, zoneId, rng, { targetIds = [] } = {}) {
  const p = prepare(state, id, slot, true);
  if (!p.ok) return p;
  const { s, weapon, dice, damage } = p;
  const range = visibleZones(state.board, s.zone).get(zoneId);
  const max = weapon.max + (hasSkill(s, 'range') ? 1 : 0);
  if (range === undefined || range < weapon.min || range > max) return fail('Esa zona está fuera de alcance o de visión.');
  s.actionsLeft--;
  if (weapon.noisy) addNoise(state, s.zone);
  const lit = s.hands.some(c => c.key === 'flashlight');
  const accuracy = Math.max(2, state.board.zones[zoneId].dark && !lit ? 6 : weapon.acc);
  const { rolls, hits } = roll(s, dice, accuracy, rng);
  let targets = zombiesIn(state, zoneId).sort(byPriority);
  if (hasSkill(s, 'sniper')) targets = chosen(targets, targetIds);
  // A distancia, sin Puntería, los aciertos no saltan a quien va detrás en la prioridad.
  const killed = kill(state, s, targets, hits, damage, !hasSkill(s, 'sniper'));
  const friendly = [];
  for (let miss = dice - hits; miss > 0; miss--) {
    const victim = state.survivors.filter(v => v !== s && v.zone === zoneId).sort((a, b) => a.wounds - b.wounds)[0];
    if (!victim) break;
    wound(state, victim, damage);
    friendly.push(victim.id);
  }
  return ok({ rolls, hits, killed, friendly });
}

export function throwMolotov(state, id, zoneId) {
  const s = getSurvivor(state, id);
  const slot = s.hands.findIndex(c => c.key === 'molotov');
  if (slot < 0) return fail('Necesitas un cóctel incendiario en las manos.');
  const range = visibleZones(state.board, s.zone).get(zoneId);
  if (range === undefined || range > 1) return fail('No llegas a lanzarlo hasta ahí.');
  if (s.actionsLeft < 1) return fail('No quedan acciones suficientes.');
  s.actionsLeft--;
  state.decks.equipmentDiscard.push(...s.hands.splice(slot, 1));
  addNoise(state, s.zone);
  const targets = zombiesIn(state, zoneId);
  const killed = kill(state, s, targets, targets.length, 99);
  const friendly = state.survivors.filter(v => v.zone === zoneId);
  friendly.forEach(v => wound(state, v, 3));
  return ok({ rolls: [], hits: targets.length, killed, friendly: friendly.map(v => v.id) });
}

export function drive(state, id, path, rng) {
  const s = getSurvivor(state, id);
  const car = carOf(state, id);
  if (!car || car.riders[0] !== id) return fail('Solo conduce quien va al volante.');
  if (!Array.isArray(path) || path.length < 1 || path.length > 2) return fail('El coche avanza 1 o 2 zonas.');
  let at = car.zone;
  for (const next of path) {
    const n = neighbors(state.board, at).find(x => x.id === next);
    if (!n || n.edge.door || state.board.zones[next].kind !== 'street') return fail('El coche no puede ir ahí.');
    at = next;
  }
  if (s.actionsLeft < 1) return fail('No quedan acciones suficientes.');
  s.actionsLeft--;
  const rolls = [], killed = [], friendly = [];
  let hits = 0;
  for (const zone of path) {
    car.zone = zone;
    state.survivors.filter(v => car.riders.includes(v.id)).forEach(v => { v.zone = zone; });
    // Solo se atropella al ir deprisa (2 zonas) y si hay zombis.
    if (path.length < 2 || !zombiesIn(state, zone).length) continue;
    const thrown = Array.from({ length: CAR_ATTACK.dice }, () => rng.d6());
    const good = thrown.filter(r => r >= CAR_ATTACK.acc).length;
    rolls.push(...thrown);
    hits += good;
    killed.push(...kill(state, s, zombiesIn(state, zone).sort(byPriority), good, CAR_ATTACK.dmg, true));
    for (let miss = CAR_ATTACK.dice - good; miss > 0; miss--) {
      const victim = state.survivors.filter(v => v.zone === zone && !carOf(state, v.id)).sort((a, b) => a.wounds - b.wounds)[0];
      if (!victim) break;
      wound(state, victim);
      friendly.push(victim.id);
    }
  }
  return ok({ rolls, hits, killed, friendly });
}
