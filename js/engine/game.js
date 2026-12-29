import { SURVIVORS, SKILLS, MISSIONS, DANGER, cardName, ZOMBIES, SIDE, WEAPONS, maxWounds } from './content.js';
import { createRng } from './rng.js';
import { neighbors, distancesFrom } from './map.js';
import { getSurvivor } from './state.js';
import * as S from './survivor.js';
import { use } from './items.js';
import { melee, ranged, throwMolotov, drive, resolveReroll, resolveFriendly } from './combat.js';
import { startActivation, runZombiePhase, zombiesBusy, resolveWounds, resolveSplit, taunt } from './zombies.js';
import { nextUp, freeOrder } from './order.js';
import { continueSpawn, queueStreetSpawns, spawnBuilding, chooseSkill, skillOptions, dangerLevel } from './spawn.js';

const { ok, fail, label, addLog } = S;
const nameOf = id => SURVIVORS.find(d => d.id === id).name;
// Los acompañantes se identifican con el prefijo c:.
const who = id => nameOf(id.replace('c:', ''));
const names = keys => keys.map(cardName).join(', ') || 'nada';

const ACTIONS = {
  move: (st, a) => S.move(st, a.survivorId, a.path),
  door: (st, a) => S.openDoor(st, a.survivorId, a.zone),
  search: (st, a, rng) => S.search(st, a.survivorId, rng),
  reorganize: (st, a) => S.reorganize(st, a.survivorId, { hands: a.hands, backpack: a.backpack }),
  trade: (st, a) => S.trade(st, a.survivorId, a.otherId, { give: a.give, take: a.take }),
  melee: (st, a, rng) => melee(st, a.survivorId, a.slot, a.targetIds, rng),
  ranged: (st, a, rng) => ranged(st, a.survivorId, a.slot, a.zone, rng, { targetIds: a.targetIds }),
  molotov: (st, a, rng) => throwMolotov(st, a.survivorId, a.zone, rng),
  objective: (st, a, rng) => S.takeObjective(st, a.survivorId, rng),
  noise: (st, a) => S.makeNoise(st, a.survivorId),
  reload: (st, a) => S.reload(st, a.survivorId),
  barricade: (st, a) => S.barricade(st, a.survivorId, a.zone),
  neutralize: (st, a) => S.neutralize(st, a.survivorId),
  taunt: (st, a) => taunt(st, a.survivorId, a.zone),
  lifesaver: (st, a) => S.lifesaver(st, a.survivorId, a.zone),
  shove: (st, a) => S.shove(st, a.survivorId, a.zone),
  seat: (st, a) => S.changeSeat(st, a.survivorId),
  escape: (st, a) => S.escape(st, a.survivorId),
  use: (st, a) => use(st, a.survivorId, a.slot, a),
  board: (st, a) => S.boardCar(st, a.survivorId),
  unboard: (st, a) => S.leaveCar(st, a.survivorId),
  drive: (st, a, rng) => drive(st, a.survivorId, a.path, rng),
  pass: (st, a) => { const s = getSurvivor(st, a.survivorId); s.done = true; s.actionsLeft = 0; return ok(); },
};

const attackText = r => `tira [${r.rolls.join(', ')}], ${r.hits} acierto(s)`
  + (r.killed.length ? `, cae: ${r.killed.map(t => ZOMBIES[t].name).join(', ')}` : '')
  + (r.friendly.length ? `, ¡hiere a ${r.friendly.map(who).join(', ')}!` : '');

const TEXT = {
  move: (a) => `va a ${label(a.path.at(-1))}`,
  door: a => `abre una puerta hacia ${label(a.zone)}`,
  search: (a, r) => `busca y encuentra: ${names(r.found)}`,
  reorganize: () => 'reorganiza su equipo',
  trade: a => `intercambia con ${nameOf(a.otherId)}`,
  melee: (a, r) => `ataca cuerpo a cuerpo: ${attackText(r)}`,
  ranged: (a, r) => `dispara a ${label(a.zone)}: ${attackText(r)}`,
  molotov: (a, r) => `lanza un cóctel a ${label(a.zone)}: ${r.killed.length} zombi(s) abrasados`,
  objective: () => 'consigue un objetivo',
  noise: () => 'hace ruido',
  reload: () => 'recarga',
  barricade: a => `tapia la puerta hacia ${label(a.zone)}`,
  neutralize: () => 'cierra una entrada de zombis',
  taunt: a => `provoca a los zombis de ${label(a.zone)}`,
  lifesaver: a => `rescata a los de ${label(a.zone)}`,
  shove: a => `empuja a los zombis hacia ${label(a.zone)}`,
  seat: () => 'se pone al volante',
  escape: () => 'escapa por la salida',
  use: (a, r) => r.did,
  board: () => 'sube al coche',
  unboard: () => 'baja del coche',
  drive: (a, r) => `conduce hasta ${label(a.path.at(-1))}` + (r.zones.length ? ` y atropella: ${r.zones.map(z => `en ${label(z.zone)}: ${attackText({ ...z, friendly: [] })}`).join('; ')}` : '')
    + (r.friendly.length ? `, ¡hiere a ${r.friendly.map(who).join(', ')}!` : ''),
  pass: () => 'termina su activación',
};

// La última tirada queda a la vista de toda la mesa.
function recordRoll(state, s, action, r, held, to) {
  state.lastRoll = { seq: (state.lastRoll?.seq || 0) + 1, who: nameOf(s.id), weapon: action.type === 'drive' ? 'Coche' : held ? cardName(held) : 'Ataque',
    from: r.from || s.zone, to: to || s.zone, ranged: Boolean(to), rolls: r.rolls, need: r.need, hits: r.hits, killed: r.killed.map(t => ZOMBIES[t].name), friendly: r.friendly.map(who),
    zones: r.zones?.map(z => ({ zone: z.zone, rolls: z.rolls, hits: z.hits, killed: z.killed.map(t => ZOMBIES[t].name) })) };
}

export function deciderId(state) {
  if (['skill', 'reroll', 'friendly'].includes(state.pending?.kind)) {
    const owner = state.players.find(p => p.id === getSurvivor(state, state.pending.ctx.survivorId).ownerId);
    if (owner?.connected) return owner.id;
  }
  // Primer jugador de la ronda; si está desconectado, el siguiente conectado.
  // Quien no lleva a nadie no decide por los demás.
  const n = state.players.length;
  const order = Array.from({ length: n }, (_, i) => state.players[(state.first + i) % n]).filter(p => p.connected);
  const playing = order.find(p => state.survivors.some(v => v.ownerId === p.id));
  if (playing || order.length) return (playing || order[0]).id;
  return state.players[state.first].id;
}

export function applyAction(state, playerId, action, rng) {
  const draft = structuredClone(state);
  const random = rng || createRng(draft.decks);
  let result;
  try { result = run(draft, playerId, action, random); }
  catch (e) { console.error(e); result = fail('Acción no válida.'); }
  if (result.ok) Object.assign(state, draft);
  return result;
}

function run(state, playerId, action, rng) {
  if (state.result) return fail('La partida ha terminado.');
  const player = state.players.find(p => p.id === playerId);
  if (!player || !action) return fail('Acción no válida.');
  if (action.type === 'resolve') return resolve(state, player, action.choice, rng);
  if (state.pending) return fail('Hay una decisión pendiente.');
  if (state.phase !== 'players' || state.players[state.turn].id !== playerId) return fail('No es tu turno.');
  const s = getSurvivor(state, action.survivorId);
  if (!s || s.ownerId !== playerId) return fail('Ese superviviente no es tuyo.');
  if (s.done) return fail('Ese superviviente ya ha actuado.');
  if (state.activeSurvivor && state.activeSurvivor !== s.id) return fail('Termina antes con el superviviente activo.');
  if (!freeOrder(state) && nextUp(state).id !== s.id) return fail(`Ahora le toca a ${nameOf(nextUp(state).id)}.`);
  if (!Object.hasOwn(ACTIONS, action.type)) return fail('Acción desconocida.');
  if (s.found.length && !['reorganize', 'pass'].includes(action.type)) return fail('Decide antes qué cartas guardas.');
  const held = s.hands[action.slot]?.key;
  // El paso de Golpe y fuga solo vale justo después del golpe.
  if (action.type !== 'move') s.freeStep = false;
  const result = ACTIONS[action.type](state, action, rng);
  if (!result.ok) return result;
  state.activeSurvivor = s.id;
  // Para señalar en el mapa qué se acaba de hacer.
  // Del cliente solo se acepta una zona que exista en el tablero.
  const aimed = action.path?.at?.(-1) ?? action.zone;
  const zone = typeof aimed === 'string' && Object.hasOwn(state.board.zones, aimed) ? aimed : s.zone;
  if (action.type !== 'pass') state.lastAct = { who: s.id, type: action.type, zone };
  if (action.type === 'pass') S.discard(state, s.found.splice(0));
  if (!['search', 'reorganize', 'objective', 'trade'].includes(action.type) && !s.found.length) s.freeReorg = false;
  addLog(state, player.name, `${nameOf(s.id)} ${TEXT[action.type](action, result)}.`);
  if (result.waiting) state.pending.ctx.held = held;
  if (result.rolls?.length) recordRoll(state, s, action, result, held, ['ranged', 'molotov'].includes(action.type) ? action.zone : undefined);
  if (result.openedRoom) spawnBuilding(state, result.openedRoom, rng);
  settle(state, rng);
  return ok();
}

function resolve(state, player, choice, rng) {
  const p = state.pending;
  if (!p) return fail('No hay nada que decidir.');
  if (deciderId(state) !== player.id) return fail('No te toca decidir.');
  const apply = { wounds: resolveWounds, split: resolveSplit, skill: chooseSkill, reroll: resolveReroll, friendly: resolveFriendly }[p.kind];
  const done = apply(state, choice, rng);
  if (!done) return fail('Opción no válida.');
  const shown = p.kind === 'wounds' ? `la herida para ${who(choice)}` : p.kind === 'split' ? `el zombi va a ${label(choice)}`
    : p.kind === 'friendly' ? `el fallo alcanza a ${who(choice)}` : p.kind === 'skill' ? SKILLS[choice] : choice === 'keep' ? 'se queda la tirada' : 'repite la tirada';
  addLog(state, player.name, `Decide: ${shown}.`);
  if (p.kind === 'reroll') {
    const s = getSurvivor(state, p.ctx.survivorId);
    if (state.pending) state.pending.ctx.held = p.ctx.held;
    addLog(state, player.name, `${nameOf(s.id)} ${attackText(done)}.`);
    recordRoll(state, s, { type: 'attack' }, done, p.ctx.held, p.ctx.ranged ? p.ctx.zone : undefined);
  }
  settle(state, rng);
  return ok();
}

export function reassign(state, survivorId, playerId, rng) {
  const s = getSurvivor(state, survivorId);
  const index = state.players.findIndex(p => p.id === playerId);
  if (!s || index < 0) return fail('No se puede reasignar.');
  s.ownerId = playerId;
  if (state.phase !== 'players' || state.result) return ok();
  if (state.activeSurvivor === s.id) state.turn = index;
  else if (!state.activeSurvivor && !state.pending) settle(state, rng || createRng(state.decks));
  return ok();
}

export function checkResult(state) {
  if (state.survivors.some(v => v.wounds >= maxWounds(v.id))) state.result = 'lost';
  if (state.result) return state.result;
  const mission = MISSIONS[state.mission];
  // La comida de la misión es la que el grupo lleve encima.
  if (mission.cards) state.collected = state.survivors.flatMap(v => [...v.hands, ...v.backpack]).filter(c => c.key === mission.objective).length;
  let won;
  if (state.mission === 'aguantar') won = DANGER.indexOf(dangerLevel(state)) >= DANGER.indexOf('orange');
  else if (state.mission === 'leyenda') won = dangerLevel(state) === 'red';
  else if (mission.barricade) won = state.board.edges.every(e => !e.broken || e.barred)
    && !state.zombies.some(z => state.board.zones[z.zone].building === state.board.shelter);
  else if (mission.cars) won = state.cars.filter(c => state.board.zones[c.zone].target).length >= 2
    && !state.zombies.some(z => state.board.zones[z.zone].target);
  else if (mission.neutralize) won = !Object.values(state.board.zones).some(z => z.spawn);
  else if (mission.crates) won = state.crates >= mission.count;
  else if (mission.kills) won = state.kills >= mission.kills;
  else won = state.collected >= mission.count;
  if (won && mission.escape) {
    won = state.survivors.every(v => v.escaped || state.board.zones[v.zone].exit) && !state.zombies.some(z => state.board.zones[z.zone].exit);
  }
  if (won) state.result = 'won';
  return state.result;
}

function exhausted(state, s) {
  const canSearch = (state.board.zones[s.zone].kind === 'building' || S.hasSkill(s, 'scavenger')) && !s.searched && !S.zombiesIn(state, s.zone).length;
  // Un movimiento gratis no sirve dentro de un coche ni si salir cuesta acciones por los zombis.
  const canMove = !S.carOf(state, s.id) && (S.hasSkill(s, 'slip') || S.hasItem(s, 'boots') || s.used.smoke || !S.zombiesIn(state, s.zone).length);
  const here = S.zombiesIn(state, s.zone).length;
  const armed = ranged => s.hands.some(c => !c.spent && WEAPONS[c.key] && (WEAPONS[c.key].max > 0) === ranged);
  const ready = k => S.hasSkill(s, k) && !s.used[k];
  // Zombis a 1 o 2 zonas por paso abierto (desde la distancia indicada).
  const reach = distancesFrom(state.board, s.zone);
  const near = min => state.zombies.some(z => reach.get(z.zone) >= min && reach.get(z.zone) <= 2);
  const [a, b] = s.hands;
  const twins = a && b && a.key === b.key && WEAPONS[a.key] && !a.spent && !b.spent
    && (WEAPONS[a.key].dual || S.hasSkill(s, 'ambidextrous') || S.hasSkill(s, WEAPONS[a.key].max > 0 ? 'gunslinger' : 'swordmaster')) ? WEAPONS[a.key] : null;
  const extra = (ready('freeMelee') && here && armed(false)) || (ready('freeRanged') && armed(true))
    || (ready('freeCombat') && ((here && armed(false)) || armed(true))) || (ready('shove') && here)
    || (ready('charge') && near(1)) || s.freeStep || (ready('taunt') && near(1))
    || (ready('lifesaver') && neighbors(state.board, s.zone).some(n => (!n.edge.door || n.edge.open) && S.zombiesIn(state, n.id).length
      && state.survivors.some(v => v.zone === n.id && !v.escaped)))
    || s.hands.some(c => c.key === 'energy' || (c.key === 'bandage' && s.wounds) || (c.key === 'smoke' && here)) || (ready('dualExpert') && twins && (twins.max > 0 || here)) || (ready('breakIn') && neighbors(state.board, s.zone).some(n => n.edge.door && !n.edge.open)) || (!s.escaped && !S.noEscape(state, s));
  return s.actionsLeft === 0 && !extra && !(s.freeReorg && (s.found.length || s.backpack.length))
    && !(S.hasSkill(s, 'freeMove') && !s.used.freeMove && canMove)
    && !(S.hasSkill(s, 'freeSearch') && !s.used.freeSearch && canSearch);
}

const SIDE_DONE = {
  coloso: st => Object.values(st.stats).some(s => s.abominations),
  edificios: st => { const all = new Set(Object.values(st.board.zones).map(z => z.building).filter(Boolean));
    return all.size > 0 && [...all].every(b => Object.values(st.board.zones).some(z => z.building === b && st.openedRooms.includes(z.room))); },
  buscadores: st => Object.values(st.stats).every(s => s.searches),
  ileso: st => st.round >= 5 && st.survivors.every(s => !s.wounds),
};

function checkSide(state) {
  if (!state.side || state.side.done || state.result || !SIDE_DONE[state.side.key](state)) return;
  state.side.done = true;
  const { s, key } = S.reward(state);
  addLog(state, 'Partida', `Objetivo secundario cumplido (${SIDE[state.side.key]}) ${nameOf(s.id)} recibe ${cardName(key)}.`);
}

function finishTurns(state) {
  const active = state.activeSurvivor && getSurvivor(state, state.activeSurvivor);
  if (active && (active.done || exhausted(state, active))) {
    active.done = true;
    S.discard(state, active.found.splice(0));
    state.activeSurvivor = null;
  }
  if (state.activeSurvivor) return true;
  const next = nextUp(state);
  if (!next) return false;
  state.turn = state.players.findIndex(p => p.id === next.ownerId);
  return true;
}

function endRound(state) {
  const here = state.survivors.filter(v => !v.escaped);
  for (const s of here) if (S.hasSkill(s, 'regen')) s.wounds = 0;
  for (const medic of here.filter(v => S.hasSkill(v, 'medic'))) {
    for (const v of here.filter(o => o.zone === medic.zone && o.wounds > 0)) {
      v.wounds--;
      S.gainXp(state, medic.id, 1);
      addLog(state, 'Partida', `${nameOf(medic.id)} cura a ${nameOf(v.id)}.`);
    }
  }
  state.noise = {};
  state.lastAct = null;
  state.first = (state.first + 1) % state.players.length;
  state.turn = state.first;
  state.round++;
  for (const s of state.survivors) {
    Object.assign(s, { actionsLeft: 3 + s.skills.filter(k => k === 'action').length, used: {}, searched: false, freeReorg: s.found.length > 0, freeStep: false, done: !!s.escaped });
    [...s.hands, ...s.backpack].forEach(c => delete c.spent);
  }
  state.phase = 'players';
  addLog(state, 'Partida', `Comienza la ronda ${state.round}.`);
}

export function settle(state, rng) {
  checkSide(state);
  while (!checkResult(state) && !state.pending) {
    if (state.skillQueue.length) {
      const next = state.skillQueue[0];
      const options = skillOptions(state, next);
      if (options.length) state.pending = { kind: 'skill', options, count: 1, ctx: { ...next } };
      else state.skillQueue.shift();
    } else if (zombiesBusy(state)) runZombiePhase(state);
    else if (state.spawnQueue.length) continueSpawn(state, rng);
    else if (state.phase === 'players') {
      if (finishTurns(state)) return;
      state.phase = 'zombies';
      state.replay = { n: state.round, steps: [] };
      addLog(state, 'Partida', 'Turno de los zombis.');
      const all = state.zombies.map(z => z.id);
      startActivation(state, all);
      startActivation(state, state.zombies.filter(z => z.type === 'runner').map(z => z.id));
    } else if (state.phase === 'zombies') {
      state.phase = 'spawn';
      queueStreetSpawns(state);
    } else endRound(state);
  }
  if (state.result) addLog(state, 'Partida', state.result === 'won' ? '¡Misión cumplida!' : 'Ha caído un superviviente. Fin.');
}
