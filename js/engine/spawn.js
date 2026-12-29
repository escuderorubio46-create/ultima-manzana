import { SPAWN_DECK, ZOMBIES, ABOMINATIONS, zombieName, THRESHOLDS, DANGER, SURVIVORS } from './content.js';
import { getSurvivor } from './state.js';
import { addLog, label, gainXp, announce } from './survivor.js';
import { startActivation, runZombiePhase, record } from './zombies.js';

export { gainXp };

export function dangerLevel(state) {
  const xp = Math.max(...state.survivors.map(v => v.xp));
  return [...DANGER].reverse().find(level => xp >= THRESHOLDS[level]);
}

function place(state, type, count, zone, rng) {
  const fest = type === 'colossus' && state.options?.fest;
  const pool = Object.keys(ABOMINATIONS).filter(k => !state.options?.colossi?.length || state.options.colossi.includes(k));
  const left = (fest ? pool.length : ZOMBIES[type].reserve) - state.zombies.filter(z => z.type === type).length;
  const ids = [];
  for (let i = 0; i < Math.min(count, left); i++) {
    const id = `z${++state.nextId}`;
    const z = { id, type, zone };
    if (type === 'colossus') {
      const free = pool.filter(k => !fest || !state.zombies.some(q => q.variant === k));
      z.variant = free[Math.floor(rng.next() * free.length)];
    }
    state.zombies.push(z);
    ids.push(id);
  }
  return { ids, short: count > left };
}

const allOf = (state, type) => state.zombies.filter(z => z.type === type).map(z => z.id);

function drawOne(state, zone, rng) {
  const d = state.decks;
  if (!d.spawn.length) d.spawn = rng.shuffle(d.spawnDiscard.splice(0));
  const cardId = d.spawn.pop();
  if (cardId === undefined) return; // los invitados no conocen la baraja
  d.spawnDiscard.push(cardId);
  const card = SPAWN_DECK[cardId];
  const level = dangerLevel(state);
  const name = ZOMBIES[card.type].name;
  announce(state, { kind: 'spawn', card: card.id, zone, level });
  if (card.kind === 'none') return addLog(state, 'Aparición', `${label(zone)}: no sale nada.`);
  if (card.kind === 'extra') {
    if (level === 'blue') return addLog(state, 'Aparición', `${label(zone)}: no sale nada.`);
    addLog(state, 'Aparición', `Activación extra de ${name}.`);
    startActivation(state, allOf(state, card.type));
    if (card.type === 'runner') startActivation(state, allOf(state, card.type));
    return;
  }
  const count = card.n[level];
  if (!count) return addLog(state, 'Aparición', `${label(zone)}: no sale nada.`);
  const { ids, short } = place(state, card.type, count, zone, rng);
  if (!ids.length && card.type === 'colossus') {
    // La carta se enseña a todos: si no sale figura, tiene que decir por qué.
    state.shown.at(-1).note = 'Ya hay un coloso en la mesa: se activa de nuevo.';
    addLog(state, 'Aparición', `${label(zone)}: el coloso que ya está se activa de nuevo.`);
  } else addLog(state, 'Aparición', `${label(zone)}: ${ids.length} ${name}(es)${card.kind === 'rush' ? ', ¡atacan ya!' : '.'}`);
  if (ids.length) record(state, { from: zone, to: [], spawn: true, text: `Aparecen ${ids.length} ${name}(es) en ${label(zone)}.` });
  const boss = state.zombies.find(q => ids.includes(q.id) && q.variant);
  if (boss) Object.assign(state.shown.at(-1), { variant: boss.variant, note: 'Solo cae con daño 3 o con un cóctel incendiario.' });
  if (card.kind === 'rush') startActivation(state, ids);
  for (const z of state.zombies.filter(q => ids.includes(q.id) && q.variant)) addLog(state, 'Aparición', `¡${zombieName(z)}! ${ABOMINATIONS[z.variant].text}`);
  if (short) {
    startActivation(state, allOf(state, card.type));
    if (card.type === 'runner') startActivation(state, allOf(state, card.type));
  }
}

export function continueSpawn(state, rng) {
  while (!state.pending && !state.result) {
    runZombiePhase(state);
    if (state.pending || !state.spawnQueue.length) return;
    drawOne(state, state.spawnQueue.shift(), rng);
  }
}

export function queueStreetSpawns(state) {
  state.spawnQueue.push(...Object.values(state.board.zones).filter(z => z.spawn && (!z.color || state.activeColors.includes(z.color)))
    .sort((a, b) => a.spawn - b.spawn).map(z => z.id));
}

export function runSpawn(state, rng) {
  queueStreetSpawns(state);
  continueSpawn(state, rng);
}

export function spawnBuilding(state, room, rng) {
  state.spawnQueue.push(...Object.values(state.board.zones).filter(z => (z.building || z.room) === room && z.dark).map(z => z.id));
  continueSpawn(state, rng);
}

export function skillOptions(state, { survivorId, level }) {
  const owned = getSurvivor(state, survivorId).skills;
  return SURVIVORS.find(d => d.id === survivorId)[level].filter(k => !owned.includes(k));
}

export function chooseSkill(state, choice) {
  const next = state.skillQueue[0];
  if (!next || !skillOptions(state, next).includes(choice)) return false;
  getSurvivor(state, next.survivorId).skills.push(choice);
  state.skillQueue.shift();
  state.pending = null;
  return true;
}
