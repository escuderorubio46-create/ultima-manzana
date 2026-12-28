import { SURVIVORS, SKILLS, MISSIONS, DANGER, cardName, ZOMBIES } from './content.js';
import { createRng } from './rng.js';
import { getSurvivor } from './state.js';
import * as S from './survivor.js';
import { melee, ranged, throwMolotov, drive } from './combat.js';
import { startActivation, runZombiePhase, zombiesBusy, resolveWounds, resolveSplit } from './zombies.js';
import { continueSpawn, queueStreetSpawns, spawnBuilding, chooseSkill, skillOptions, dangerLevel } from './spawn.js';

const { ok, fail, label, addLog } = S;
const nameOf = id => SURVIVORS.find(d => d.id === id).name;
const names = keys => keys.map(cardName).join(', ') || 'nada';

const ACTIONS = {
  move: (st, a) => S.move(st, a.survivorId, a.path),
  door: (st, a) => S.openDoor(st, a.survivorId, a.zone),
  search: (st, a, rng) => S.search(st, a.survivorId, rng),
  reorganize: (st, a) => S.reorganize(st, a.survivorId, { hands: a.hands, backpack: a.backpack }),
  trade: (st, a) => S.trade(st, a.survivorId, a.otherId, { give: a.give, take: a.take }),
  melee: (st, a, rng) => melee(st, a.survivorId, a.slot, a.targetIds, rng),
  ranged: (st, a, rng) => ranged(st, a.survivorId, a.slot, a.zone, rng, { targetIds: a.targetIds }),
  molotov: (st, a) => throwMolotov(st, a.survivorId, a.zone),
  objective: (st, a, rng) => S.takeObjective(st, a.survivorId, rng),
  noise: (st, a) => S.makeNoise(st, a.survivorId),
  board: (st, a) => S.boardCar(st, a.survivorId),
  unboard: (st, a) => S.leaveCar(st, a.survivorId),
  drive: (st, a, rng) => drive(st, a.survivorId, a.path, rng),
  pass: (st, a) => { const s = getSurvivor(st, a.survivorId); s.done = true; s.actionsLeft = 0; return ok(); },
};

const attackText = r => `tira [${r.rolls.join(', ')}], ${r.hits} acierto(s)`
  + (r.killed.length ? `, cae: ${r.killed.map(t => ZOMBIES[t].name).join(', ')}` : '')
  + (r.friendly.length ? `, ¡hiere a ${r.friendly.map(nameOf).join(', ')}!` : '');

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
  board: () => 'sube al coche',
  unboard: () => 'baja del coche',
  drive: (a, r) => `conduce hasta ${label(a.path.at(-1))}` + (r.rolls.length ? ` y atropella: ${attackText(r)}` : ''),
  pass: () => 'termina su activación',
};

export function deciderId(state) {
  if (state.pending?.kind === 'skill') return getSurvivor(state, state.pending.ctx.survivorId).ownerId;
  // Primer jugador de la ronda; si está desconectado, el siguiente conectado.
  const n = state.players.length;
  for (let i = 0; i < n; i++) {
    const p = state.players[(state.first + i) % n];
    if (p.connected) return p.id;
  }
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
  if (!Object.hasOwn(ACTIONS, action.type)) return fail('Acción desconocida.');
  const result = ACTIONS[action.type](state, action, rng);
  if (!result.ok) return result;
  state.activeSurvivor = s.id;
  if (!['search', 'reorganize', 'objective'].includes(action.type)) S.discard(state, s.found.splice(0));
  addLog(state, player.name, `${nameOf(s.id)} ${TEXT[action.type](action, result)}.`);
  if (result.openedRoom) spawnBuilding(state, result.openedRoom, rng);
  settle(state, rng);
  return ok();
}

function resolve(state, player, choice, rng) {
  const p = state.pending;
  if (!p) return fail('No hay nada que decidir.');
  if (deciderId(state) !== player.id) return fail('No te toca decidir.');
  const apply = { wounds: resolveWounds, split: resolveSplit, skill: chooseSkill }[p.kind];
  if (!apply(state, choice)) return fail('Opción no válida.');
  const shown = p.kind === 'wounds' ? `la herida para ${nameOf(choice)}` : p.kind === 'split' ? `el zombi va a ${label(choice)}` : SKILLS[choice];
  addLog(state, player.name, `Decide: ${shown}.`);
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
  if (state.survivors.some(v => v.wounds >= 3)) state.result = 'lost';
  if (state.result) return state.result;
  const mission = MISSIONS[state.mission];
  let won;
  if (state.mission === 'aguantar') won = dangerLevel(state) === DANGER.at(-1);
  else won = state.collected >= mission.count;
  if (won && state.mission === 'salida') {
    won = state.survivors.every(v => state.board.zones[v.zone].exit) && !state.zombies.some(z => state.board.zones[z.zone].exit);
  }
  if (won) state.result = 'won';
  return state.result;
}

function exhausted(state, s) {
  const canSearch = state.board.zones[s.zone].kind === 'building' && !s.searched && !S.zombiesIn(state, s.zone).length;
  return s.actionsLeft === 0 && !s.freeReorg
    && !(S.hasSkill(s, 'freeMove') && !s.used.freeMove)
    && !(S.hasSkill(s, 'freeSearch') && !s.used.freeSearch && canSearch);
}

function finishTurns(state) {
  const active = state.activeSurvivor && getSurvivor(state, state.activeSurvivor);
  if (active && (active.done || exhausted(state, active))) {
    active.done = true;
    S.discard(state, active.found.splice(0));
    state.activeSurvivor = null;
  }
  if (state.activeSurvivor) return true;
  const n = state.players.length;
  const start = (state.turn - state.first + n) % n;
  for (let i = start; i < n; i++) {
    const turn = (state.first + i) % n;
    if (state.survivors.some(v => v.ownerId === state.players[turn].id && !v.done)) { state.turn = turn; return true; }
  }
  // Un superviviente reasignado a un jugador que ya pasó también debe actuar.
  const left = state.survivors.find(v => !v.done);
  if (left) { state.turn = state.players.findIndex(p => p.id === left.ownerId); return true; }
  return false;
}

function endRound(state) {
  state.noise = {};
  state.first = (state.first + 1) % state.players.length;
  state.turn = state.first;
  state.round++;
  for (const s of state.survivors) {
    Object.assign(s, { actionsLeft: 3 + s.skills.filter(k => k === 'action').length, used: {}, searched: false, freeReorg: false, done: false });
  }
  state.phase = 'players';
  addLog(state, 'Partida', `Comienza la ronda ${state.round}.`);
}

export function settle(state, rng) {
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
