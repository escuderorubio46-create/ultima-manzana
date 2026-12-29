import { WEAPONS, ZOMBIES, hpOf, maxWounds } from './content.js';
import { getSurvivor } from './state.js';
import { visibleZones } from './vision.js';
import { ok, fail, hasSkill, zombiesIn, addNoise, gainXp, carOf, hasItem, sniff, exposed, loseCompanion, companionsOf, discard } from './survivor.js';
import { neighbors } from './map.js';

// El azar de la acción en curso, para lo que se roba al matar.
let random;

export const CAR_ATTACK = { dice: 3, acc: 4, dmg: 2 };

export function wound(state, survivor, amount = 1) {
  // El chaleco para la primera herida y se tira.
  for (const list of [survivor.hands, survivor.backpack]) {
    const i = list.findIndex(c => c.key === 'vest');
    if (i < 0 || amount < 1) continue;
    discard(state, list.splice(i, 1));
    amount--;
    break;
  }
  if (!amount) return 0;
  survivor.wounds += amount;
  const tally = state.stats?.[survivor.id];
  if (tally) tally.wounds = (tally.wounds || 0) + amount;
  if (survivor.wounds >= maxWounds(survivor.id)) state.result = 'lost';
  return amount;
}

function prepare(state, id, slot, ranged) {
  const s = getSurvivor(state, id);
  const card = s.hands[slot];
  const weapon = card && WEAPONS[card.key];
  if (!weapon || (ranged ? weapon.max < 1 : weapon.max > 0)) return fail('Esa arma no sirve para este ataque.');
  if (card.spent) return fail('Está descargada: gasta 1 acción en recargar.');
  // Primero se gasta el combate gratis propio de ese tipo, después el de cualquiera.
  const other = s.hands[1 - slot];
  const twinned = weapon.dual || hasSkill(s, 'ambidextrous') || hasSkill(s, ranged ? 'gunslinger' : 'swordmaster');
  const dual = other?.key === card.key && twinned && !other.spent;
  const free = [ranged ? 'freeRanged' : 'freeMelee', 'freeCombat', ...(dual ? ['dualExpert'] : [])].find(k => hasSkill(s, k) && !s.used[k]);
  if (!free && s.actionsLeft < 1) return fail('No quedan acciones suficientes.');
  const spend = () => { if (free) s.used[free] = true; else s.actionsLeft--; };
  if (choked(state, s)) return fail(CHOKED);
  const bonus = hasSkill(s, ranged ? 'diceRanged' : 'diceMelee') ? 1 : 0;
  // Bárbaro y Ráfaga cambian los dados del arma por los zombis de la zona atacada.
  const dice = zone => {
    const swarm = hasSkill(s, ranged ? 'fullAuto' : 'barbarian') ? zombiesIn(state, zone).length : 0;
    return (Math.max(weapon.dice, swarm) + bonus) * (dual ? 2 : 1);
  };
  const base = !ranged && hasSkill(s, 'superStrength') ? Math.max(3, weapon.dmg) : weapon.dmg;
  const damage = base + (!ranged && hasSkill(s, 'damageMelee') ? 1 : 0);
  const fired = () => { if (weapon.reload && !hasSkill(s, 'freeReload')) [card, ...(dual ? [other] : [])].forEach(c => { c.spent = true; }); };
  const accuracy = Math.max(2, weapon.acc - (hasSkill(s, ranged ? 'plusRanged' : 'plusMelee') ? 1 : 0));
  return ok({ s, weapon, dice, damage, fired, spend, accuracy });
}

const throwDice = (dice, rng) => Array.from({ length: dice }, () => rng.d6());
// Con un 6, +1 dado: se tira después de decidir si se repite.
function explode(state, ctx, rng) {
  if (!hasSkill(getSurvivor(state, ctx.survivorId), 'sixDie')) return;
  for (let i = 0; i < ctx.rolls.length && ctx.rolls.length < 40; i++) if (ctx.rolls[i] === 6) ctx.rolls.push(rng.d6());
}

// Tira los dados; si el jugador puede repetir y ha fallado alguno, decide antes de aplicar.
function attack(state, s, weapon, ctx, rng) {
  ctx.rolls = throwDice(ctx.dice, rng);
  ctx.rerolls = (hasSkill(s, 'lucky') ? 1 : 0) + (weapon.ammo && hasItem(s, weapon.ammo) ? 1 : 0);
  return settleRoll(state, ctx, rng);
}

function settleRoll(state, ctx, rng) {
  const hits = ctx.rolls.filter(r => r >= ctx.accuracy).length;
  const zone = ctx.ranged ? ctx.zone : getSurvivor(state, ctx.survivorId).zone;
  const wanted = zombiesIn(state, zone).filter(z => hpOf(z) <= ctx.damage).length;
  const shooter = getSurvivor(state, ctx.survivorId);
  const risk = ctx.ranged && !ctx.sniper && !hasSkill(shooter, 'steadyHand')
    && exposed(state, ctx.survivorId, zone).length > 0;
  // Si ya cae todo lo que puede caer y no hay a quién herir, no se pregunta.
  const enough = wanted > 0 && hits >= wanted && !risk;
  if (!ctx.rerolls || enough || hits === ctx.rolls.length) { explode(state, ctx, rng); return finish(state, ctx); }
  state.pending = { kind: 'reroll', options: ['reroll', 'keep'], count: 1, ctx };
  return ok({ rolls: ctx.rolls, hits: ctx.rolls.filter(r => r >= ctx.accuracy).length, need: ctx.accuracy, killed: [], friendly: [], waiting: true });
}

export function resolveReroll(state, choice, rng) {
  const p = state.pending;
  if (p?.kind !== 'reroll' || !p.options.includes(choice)) return false;
  random = rng;
  const ctx = p.ctx;
  state.pending = null;
  if (choice === 'reroll') { ctx.rolls = throwDice(ctx.dice, rng); ctx.rerolls--; return settleRoll(state, ctx, rng); }
  explode(state, ctx, rng);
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
    if (killed.length && hasSkill(s, 'hitRun')) s.freeStep = true;
    return ok({ rolls, hits, need: ctx.accuracy, killed, friendly: [] });
  }
  // Con la misma prioridad, primero los que este arma puede matar.
  let targets = zombiesIn(state, ctx.zone).sort((a, b) => byPriority(a, b) || (hpOf(a) > ctx.damage) - (hpOf(b) > ctx.damage));
  if (ctx.sniper) targets = chosen(targets, ctx.targetIds);
  // A distancia, sin Puntería, los aciertos no saltan a quien va detrás en la prioridad.
  const killed = kill(state, s, targets, hits, ctx.damage, !ctx.sniper);
  if (killed.length && hasSkill(s, 'hitRun')) s.freeStep = true;
  const misses = ctx.sniper || hasSkill(s, 'steadyHand') ? 0 : rolls.length - hits;
  const friends = exposed(state, s.id, ctx.zone);
  const hurt = { survivorId: s.id, shooter: s.id, zone: ctx.zone, damage: ctx.damage, spared: [] };
  const friendly = [];
  if (misses && friends.length > 1) state.pending = { kind: 'friendly', options: friends, count: misses, ctx: hurt };
  else if (friends.length) for (let i = 0; i < misses && !state.result; i++) stray(state, friends[0], hurt, friendly);
  return ok({ rolls, hits, need: ctx.accuracy, killed, friendly });
}

// Un fallo que alcanza a un compañero. Duro ignora 1 herida de ese disparo.
function stray(state, id, ctx, friendly) {
  if (id.startsWith('c:')) { loseCompanion(state, id); friendly.push(id); return; }
  const victim = getSurvivor(state, id);
  let amount = ctx.damage;
  if (hasSkill(victim, 'tough') && !ctx.spared.includes(victim.id)) { ctx.spared.push(victim.id); amount--; }
  if (!amount) return;
  if (!wound(state, victim, amount)) return;
  friendly.push(victim.id);
  state.stats[ctx.shooter].friendly++;
}

export function resolveFriendly(state, choice) {
  const p = state.pending;
  if (p?.kind !== 'friendly' || !p.options.includes(choice)) return false;
  stray(state, choice, p.ctx, []);
  if (!--p.count) {
    state.pending = null;
    if (p.ctx.car && !state.result) runOver(state, p.ctx, p.ctx.next);
  }
  return true;
}

function kill(state, s, targets, hits, damage, absorb = false) {
  const killed = [], zones = new Set();
  for (const z of targets.slice(0, hits)) {
    if (damage < hpOf(z)) { if (absorb) break; continue; }
    state.zombies.splice(state.zombies.indexOf(z), 1);
    zones.add(z.zone);
    killed.push(z.type);
    state.kills++;
    state.stats[s.id].kills++;
    if (z.type === 'colossus') state.stats[s.id].abominations++;
    gainXp(state, s.id, ZOMBIES[z.type].xp);
  }
  for (const zone of zones) {
    if (zombiesIn(state, zone).length) continue;
    for (const v of present(state).filter(o => o.zone === zone && hasSkill(o, 'holdNose'))) sniff(state, v, random);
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
  const { s, weapon, damage, fired, spend, accuracy } = p;
  if (!zombiesIn(state, s.zone).length) return fail('No hay zombis en tu zona.');
  random = rng;
  const dice = p.dice(s.zone);
  spend();
  fired();
  if (weapon.noisy) addNoise(state, s.zone);
  return attack(state, s, weapon, { survivorId: id, ranged: false, dice, damage, accuracy, targetIds }, rng);
}

export function ranged(state, id, slot, zoneId, rng, { targetIds = [] } = {}) {
  const p = prepare(state, id, slot, true);
  if (!p.ok) return p;
  const { s, weapon, damage, fired, spend } = p;
  const range = visibleZones(state.board, s.zone, hasSkill(s, 'homeDefender')).get(zoneId);
  const max = weapon.max + (hasSkill(s, 'range') ? 1 : 0) + (hasItem(s, 'binoculars') ? 1 : 0);
  const blank = range === 0 && hasSkill(s, 'pointBlank');
  if (range === undefined || (range < weapon.min && !blank) || range > max) return fail('Esa zona está fuera de alcance o de visión.');
  spend();
  fired();
  if (weapon.noisy) addNoise(state, s.zone);
  const dark = state.options?.dark === true && state.board.zones[zoneId].dark && !hasItem(s, 'flashlight');
  const accuracy = dark ? 6 - (hasSkill(s, 'plusRanged') ? 1 : 0) : p.accuracy;
  const sniper = blank || Boolean(weapon.sniper) || hasSkill(s, 'sniper');
  random = rng;
  const dice = p.dice(zoneId);
  return attack(state, s, weapon, { survivorId: id, ranged: true, zone: zoneId, dice, damage, accuracy, targetIds, sniper }, rng);
}

export function throwMolotov(state, id, zoneId, rng) {
  const s = getSurvivor(state, id);
  const slot = s.hands.findIndex(c => c.key === 'molotov');
  if (slot < 0) return fail('Necesitas un cóctel incendiario en las manos.');
  const range = visibleZones(state.board, s.zone).get(zoneId);
  if (range === undefined || range > 1) return fail('No llegas a lanzarlo hasta ahí.');
  const free = ['freeRanged', 'freeCombat'].find(k => hasSkill(s, k) && !s.used[k]);
  if (!free && s.actionsLeft < 1) return fail('No quedan acciones suficientes.');
  if (choked(state, s)) return fail(CHOKED);
  random = rng;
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

// Los fallos de un atropello alcanzan a los peatones como en el fuego amigo: si hay varios, deciden los jugadores.
function runOver(state, base, queue, friendly = []) {
  const riding = id => state.cars.some(c => c.riders.includes(id));
  for (let i = 0; i < queue.length && !state.result; i++) {
    const { zone, misses } = queue[i];
    const walkers = present(state).filter(v => v.zone === zone && !riding(v.id));
    const options = [...walkers.filter(v => !hasSkill(v, 'lowProfile')).map(v => v.id),
      ...walkers.flatMap(v => companionsOf(state, v.id).map(c => `c:${c.id}`))];
    const ctx = { ...base, zone, spared: [], next: queue.slice(i + 1) };
    if (options.length > 1) { state.pending = { kind: 'friendly', options, count: misses, ctx }; return; }
    for (let miss = 0; options.length && miss < misses && !state.result; miss++) stray(state, options[0], ctx, friendly);
  }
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
  random = rng;
  const rolls = [], killed = [], friendly = [], missed = [], zones = [], from = car.zone;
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
    const down = kill(state, s, zombiesIn(state, zone).sort((a, b) => (hpOf(a) > CAR_ATTACK.dmg) - (hpOf(b) > CAR_ATTACK.dmg) || byPriority(a, b)), good, CAR_ATTACK.dmg);
    killed.push(...down);
    zones.push({ zone, rolls: thrown, hits: good, killed: down });
    if (good < CAR_ATTACK.dice) missed.push({ zone, misses: CAR_ATTACK.dice - good });
  }
  runOver(state, { survivorId: id, shooter: id, damage: CAR_ATTACK.dmg, car: true }, missed, friendly);
  return ok({ rolls, hits, need: CAR_ATTACK.acc, killed, friendly, zones, from });
}
