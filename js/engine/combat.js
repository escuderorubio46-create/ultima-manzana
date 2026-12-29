import { WEAPONS, ZOMBIES, hpOf, maxWounds } from './content.js';
import { getSurvivor } from './state.js';
import { visibleZones } from './vision.js';
import { ok, fail, hasSkill, zombiesIn, addNoise, gainXp, carOf, hasItem } from './survivor.js';
import { neighbors } from './map.js';

// El reglamento consultado no da estos valores: son propios.
export const CAR_ATTACK = { dice: 3, acc: 4, dmg: 2 };

export function wound(state, survivor, amount = 1) {
  survivor.wounds += amount;
  if (survivor.wounds >= maxWounds(survivor.id)) state.result = 'lost';
}

function prepare(state, id, slot, ranged) {
  const s = getSurvivor(state, id);
  const card = s.hands[slot];
  const weapon = card && WEAPONS[card.key];
  if (!weapon || (ranged ? weapon.max < 1 : weapon.max > 0)) return fail('Esa arma no sirve para este ataque.');
  if (card.spent) return fail('Está descargada: gasta 1 acción en recargar.');
  // Primero se gasta el combate gratis propio de ese tipo, después el de cualquiera.
  const free = [ranged ? 'freeRanged' : 'freeMelee', 'freeCombat'].find(k => hasSkill(s, k) && !s.used[k]);
  if (!free && s.actionsLeft < 1) return fail('No quedan acciones suficientes.');
  const spend = () => { if (free) s.used[free] = true; else s.actionsLeft--; };
  if (choked(state, s)) return fail(CHOKED);
  const other = s.hands[1 - slot];
  const dual = other?.key === card.key && (weapon.dual || hasSkill(s, 'ambidextrous')) && !other.spent;
  const dice = (weapon.dice + (hasSkill(s, ranged ? 'diceRanged' : 'diceMelee') ? 1 : 0)) * (dual ? 2 : 1);
  const damage = weapon.dmg + (!ranged && hasSkill(s, 'damageMelee') ? 1 : 0);
  const fired = () => { if (weapon.reload) [card, ...(dual ? [other] : [])].forEach(c => { c.spent = true; }); };
  const accuracy = Math.max(2, weapon.acc - (hasSkill(s, ranged ? 'plusRanged' : 'plusMelee') ? 1 : 0));
  return ok({ s, weapon, dice, damage, fired, spend, accuracy });
}

const throwDice = (dice, rng) => Array.from({ length: dice }, () => rng.d6());

// Tira los dados; si el jugador puede repetir y ha fallado alguno, decide antes de aplicar.
function attack(state, s, weapon, ctx, rng) {
  ctx.rolls = throwDice(ctx.dice, rng);
  ctx.rerolls = (hasSkill(s, 'lucky') ? 1 : 0) + (weapon.ammo && hasItem(s, weapon.ammo) ? 1 : 0);
  return settleRoll(state, ctx);
}

function settleRoll(state, ctx) {
  const hits = ctx.rolls.filter(r => r >= ctx.accuracy).length;
  const zone = ctx.ranged ? ctx.zone : getSurvivor(state, ctx.survivorId).zone;
  const wanted = zombiesIn(state, zone).filter(z => hpOf(z) <= ctx.damage).length;
  const risk = ctx.ranged && !ctx.sniper && present(state).some(v => v.id !== ctx.survivorId && v.zone === zone);
  // Si ya cae todo lo que puede caer y no hay a quién herir, no se pregunta.
  const enough = wanted > 0 && hits >= wanted && !risk;
  if (!ctx.rerolls || enough || hits === ctx.rolls.length) return finish(state, ctx);
  state.pending = { kind: 'reroll', options: ['reroll', 'keep'], count: 1, ctx };
  return ok({ rolls: ctx.rolls, hits: ctx.rolls.filter(r => r >= ctx.accuracy).length, killed: [], friendly: [], waiting: true });
}

export function resolveReroll(state, choice, rng) {
  const p = state.pending;
  if (p?.kind !== 'reroll' || !p.options.includes(choice)) return false;
  const ctx = p.ctx;
  state.pending = null;
  if (choice === 'reroll') { ctx.rolls = throwDice(ctx.dice, rng); ctx.rerolls--; return settleRoll(state, ctx); }
  return finish(state, ctx);
}

function finish(state, ctx) {
  const s = getSurvivor(state, ctx.survivorId);
  const rolls = ctx.rolls, hits = rolls.filter(r => r >= ctx.accuracy).length;
  if (!ctx.ranged) {
    // Sin elección expresa, primero los que el arma puede matar, los más peligrosos antes.
    const sorted = zombiesIn(state, s.zone).sort((a, b) => (hpOf(a) > ctx.damage) - (hpOf(b) > ctx.damage) || byPriority(a, b));
    const order = chosen(sorted, ctx.targetIds);
    const killed = kill(state, s, order, hits, ctx.damage);
    // Segador: una vez por golpe, cae otro igual que el primero.
    if (hasSkill(s, 'reaper') && killed.length) killed.push(...kill(state, s, zombiesIn(state, s.zone).filter(z => z.type === killed[0]), 1, ctx.damage));
    return ok({ rolls, hits, killed, friendly: [] });
  }
  // Con la misma prioridad, primero los que este arma puede matar.
  let targets = zombiesIn(state, ctx.zone).sort((a, b) => byPriority(a, b) || (hpOf(a) > ctx.damage) - (hpOf(b) > ctx.damage));
  if (ctx.sniper) targets = chosen(targets, ctx.targetIds);
  // A distancia, sin Puntería, los aciertos no saltan a quien va detrás en la prioridad.
  const killed = kill(state, s, targets, hits, ctx.damage, !ctx.sniper);
  const misses = ctx.sniper ? 0 : rolls.length - hits;
  const friends = present(state).filter(v => v !== s && v.zone === ctx.zone);
  const hurt = { survivorId: s.id, shooter: s.id, zone: ctx.zone, damage: ctx.damage, spared: [] };
  const friendly = [];
  if (misses && friends.length > 1) state.pending = { kind: 'friendly', options: friends.map(v => v.id), count: misses, ctx: hurt };
  else if (friends.length) for (let i = 0; i < misses && !state.result; i++) stray(state, friends[0], hurt, friendly);
  return ok({ rolls, hits, killed, friendly });
}

// Un fallo que alcanza a un compañero. Duro ignora 1 herida de ese disparo.
function stray(state, victim, ctx, friendly) {
  let amount = ctx.damage;
  if (hasSkill(victim, 'tough') && !ctx.spared.includes(victim.id)) { ctx.spared.push(victim.id); amount--; }
  if (!amount) return;
  wound(state, victim, amount);
  friendly.push(victim.id);
  state.stats[ctx.shooter].friendly++;
}

export function resolveFriendly(state, choice) {
  const p = state.pending;
  if (p?.kind !== 'friendly' || !p.options.includes(choice)) return false;
  stray(state, getSurvivor(state, choice), p.ctx, []);
  if (!--p.count) state.pending = null;
  return true;
}

function kill(state, s, targets, hits, damage, absorb = false) {
  const killed = [];
  for (const z of targets.slice(0, hits)) {
    if (damage < hpOf(z)) { if (absorb) break; continue; }
    state.zombies.splice(state.zombies.indexOf(z), 1);
    killed.push(z.type);
    state.kills++;
    state.stats[s.id].kills++;
    if (z.type === 'colossus') state.stats[s.id].abominations++;
    gainXp(state, s.id, ZOMBIES[z.type].xp);
  }
  return killed;
}

const rank = z => z.variant === 'howler' ? 0 : ZOMBIES[z.type].priority;
const byPriority = (a, b) => rank(a) - rank(b);
// Junto al coloso tóxico nadie puede combatir.
const choked = (state, s) => zombiesIn(state, s.zone).some(z => z.variant === 'toxic');
const CHOKED = 'El coloso tóxico no os deja combatir: salid de su zona.';
const present = state => state.survivors.filter(v => !v.escaped);
const chosen = (list, ids) => [...[...new Set(Array.isArray(ids) ? ids : [])].map(i => list.find(z => z.id === i)).filter(Boolean),
  ...list.filter(z => !(Array.isArray(ids) && ids.includes(z.id)))];

export function melee(state, id, slot, targetIds = [], rng) {
  const p = prepare(state, id, slot, false);
  if (!p.ok) return p;
  const { s, weapon, dice, damage, fired, spend, accuracy } = p;
  if (!zombiesIn(state, s.zone).length) return fail('No hay zombis en tu zona.');
  spend();
  fired();
  if (weapon.noisy) addNoise(state, s.zone);
  return attack(state, s, weapon, { survivorId: id, ranged: false, dice, damage, accuracy, targetIds }, rng);
}

export function ranged(state, id, slot, zoneId, rng, { targetIds = [] } = {}) {
  const p = prepare(state, id, slot, true);
  if (!p.ok) return p;
  const { s, weapon, dice, damage, fired, spend } = p;
  const range = visibleZones(state.board, s.zone).get(zoneId);
  const max = weapon.max + (hasSkill(s, 'range') ? 1 : 0);
  if (range === undefined || range < weapon.min || range > max) return fail('Esa zona está fuera de alcance o de visión.');
  spend();
  fired();
  if (weapon.noisy) addNoise(state, s.zone);
  const dark = state.options?.dark !== false && state.board.zones[zoneId].dark && !hasItem(s, 'flashlight');
  const accuracy = dark ? 6 - (hasSkill(s, 'plusRanged') ? 1 : 0) : p.accuracy;
  const sniper = Boolean(weapon.sniper) || hasSkill(s, 'sniper');
  return attack(state, s, weapon, { survivorId: id, ranged: true, zone: zoneId, dice, damage, accuracy, targetIds, sniper }, rng);
}

export function throwMolotov(state, id, zoneId) {
  const s = getSurvivor(state, id);
  const slot = s.hands.findIndex(c => c.key === 'molotov');
  if (slot < 0) return fail('Necesitas un cóctel incendiario en las manos.');
  const range = visibleZones(state.board, s.zone).get(zoneId);
  if (range === undefined || range > 1) return fail('No llegas a lanzarlo hasta ahí.');
  const free = ['freeRanged', 'freeCombat'].find(k => hasSkill(s, k) && !s.used[k]);
  if (!free && s.actionsLeft < 1) return fail('No quedan acciones suficientes.');
  if (choked(state, s)) return fail(CHOKED);
  if (free) s.used[free] = true; else s.actionsLeft--;
  state.decks.equipmentDiscard.push(...s.hands.splice(slot, 1));
  addNoise(state, s.zone);
  const all = zombiesIn(state, zoneId);
  const armored = all.filter(z => z.variant === 'armored');
  const targets = armored.length ? armored : all;
  const killed = kill(state, s, targets, targets.length, 99);
  const friendly = armored.length ? [] : present(state).filter(v => v.zone === zoneId);
  friendly.forEach(v => wound(state, v, 3));
  state.stats[s.id].friendly += friendly.length;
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
  if (path[1] === car.zone) return fail('El coche no puede dar media vuelta.');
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
      const victim = present(state).filter(v => v.zone === zone && !carOf(state, v.id)).sort((a, b) => a.wounds - b.wounds)[0];
      if (!victim) break;
      wound(state, victim, CAR_ATTACK.dmg);
      friendly.push(victim.id);
    }
  }
  return ok({ rolls, hits, killed, friendly });
}
