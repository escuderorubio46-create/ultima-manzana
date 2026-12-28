import { neighbors, distancesFrom } from './map.js';
import { visibleZones } from './vision.js';
import { SURVIVORS, ZOMBIES } from './content.js';
import { getSurvivor } from './state.js';
import { hasSkill, addLog, label } from './survivor.js';
import { wound } from './combat.js';

const survivorsIn = (state, zone) => state.survivors.filter(v => v.zone === zone);
const noiseAt = (state, zone) => (state.noise[zone] || 0) + survivorsIn(state, zone).length;
const loudest = (state, zones) => {
  const max = Math.max(0, ...zones.map(z => noiseAt(state, z)));
  return max ? zones.filter(z => noiseAt(state, z) === max) : [];
};

export function targetZones(state, zombie) {
  const seen = [...visibleZones(state.board, zombie.zone).keys()].filter(z => survivorsIn(state, z).length);
  return loudest(state, seen.length ? seen : Object.keys(state.board.zones));
}

function nextSteps(state, zombie) {
  const exits = neighbors(state.board, zombie.zone).filter(n => !n.edge.door || n.edge.open).map(n => n.id);
  const steps = new Set();
  for (const target of targetZones(state, zombie)) {
    // Si una puerta cerrada corta el camino, avanzan hasta ella.
    let dist = distancesFrom(state.board, target);
    if (!dist.has(zombie.zone)) dist = distancesFrom(state.board, target, true);
    for (const e of exits) if (dist.get(e) === dist.get(zombie.zone) - 1) steps.add(e);
  }
  return [...steps].sort();
}

export function startActivation(state, ids) {
  if (ids.length) state.zphase.passes.push(ids);
}

export const zombiesBusy = state => state.zphase.queue.length > 0 || state.zphase.passes.length > 0;

function plan(state, ids) {
  const active = state.zombies.filter(z => ids.includes(z.id));
  const attacks = {}, moves = {};
  for (const z of active) {
    if (survivorsIn(state, z.zone).length) attacks[z.zone] = (attacks[z.zone] || 0) + 1;
    else (moves[`${z.zone}|${z.type}`] ||= []).push(z);
  }
  return [
    ...Object.entries(attacks).map(([zone, count]) => ({ kind: 'attack', zone, count })),
    ...Object.values(moves).map(group => ({ kind: 'move', type: group[0].type, ids: group.map(z => z.id), options: nextSteps(state, group[0]) })),
  ];
}

function hit(state, survivor) {
  const name = SURVIVORS.find(d => d.id === survivor.id).name;
  if (hasSkill(survivor, 'tough') && !survivor.used.tough) {
    survivor.used.tough = true;
    addLog(state, 'Zombis', `${name} aguanta un golpe sin herida.`);
    return;
  }
  wound(state, survivor);
  addLog(state, 'Zombis', `${name} recibe una herida (${survivor.wounds}/3).`);
}

const place = (state, ids, to) => ids.forEach(id => { const z = state.zombies.find(x => x.id === id); if (z) z.zone = to; });

export function runZombiePhase(state) {
  const zp = state.zphase;
  while (!state.pending && !state.result) {
    if (!zp.queue.length) {
      if (!zp.passes.length) return;
      zp.queue = plan(state, zp.passes.shift());
      continue;
    }
    const task = zp.queue[0];
    if (task.kind === 'attack') {
      const victims = survivorsIn(state, task.zone);
      if (victims.length > 1) {
        state.pending = { kind: 'wounds', options: victims.map(v => v.id), count: task.count, ctx: { zone: task.zone } };
        return;
      }
      while (victims.length && task.count > 0 && !state.result) { hit(state, victims[0]); task.count--; }
      zp.queue.shift();
      continue;
    }
    const { options, ids, type } = task;
    zp.queue.shift();
    if (!options.length) continue;
    const share = Math.floor(ids.length / options.length);
    options.forEach((to, i) => place(state, ids.slice(i * share, (i + 1) * share), to));
    const rest = ids.slice(share * options.length);
    if (options.length === 1 || !share) addLog(state, 'Zombis', `Avanzan ${ids.length} ${ZOMBIES[type].name}(es).`);
    if (rest.length) state.pending = { kind: 'split', options: [...options], count: rest.length, ctx: { ids: rest } };
  }
}

export function resolveWounds(state, choice) {
  const p = state.pending;
  if (p?.kind !== 'wounds' || !p.options.includes(choice)) return false;
  hit(state, getSurvivor(state, choice));
  const task = state.zphase.queue[0];
  task.count--; p.count--;
  if (!p.count) { state.zphase.queue.shift(); state.pending = null; }
  return true;
}

export function resolveSplit(state, choice) {
  const p = state.pending;
  if (p?.kind !== 'split' || !p.options.includes(choice)) return false;
  place(state, [p.ctx.ids.shift()], choice);
  addLog(state, 'Zombis', `Un zombi rezagado va a ${label(choice)}.`);
  p.options.splice(p.options.indexOf(choice), 1);
  if (!--p.count) state.pending = null;
  return true;
}
