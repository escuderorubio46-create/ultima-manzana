import { neighbors, distancesFrom } from './map.js';
import { visibleZones } from './vision.js';
import { SURVIVORS, ZOMBIES, maxWounds } from './content.js';
import { getSurvivor } from './state.js';
import { hasSkill, addLog, label, companionsOf, loseCompanion, ok, fail, zombiesIn } from './survivor.js';
import { wound } from './combat.js';

const survivorsIn = (state, zone) => state.survivors.filter(v => v.zone === zone && !v.escaped);
const noiseAt = (state, zone) => (state.noise[zone] || 0) + (state.board.zones[zone].alarm ? 3 : 0)
  + survivorsIn(state, zone).reduce((n, v) => n + 1 + companionsOf(state, v.id).length, 0);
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
    // Sin camino abierto no se mueven.
    const dist = distancesFrom(state.board, target);
    if (!dist.has(zombie.zone)) continue;
    for (const e of exits) if (dist.get(e) === dist.get(zombie.zone) - 1) steps.add(e);
  }
  return [...steps].sort();
}

// Lo que harán si nadie cambia nada: para planear en voz alta.
export function zombieIntent(state) {
  const groups = new Map();
  for (const z of state.zombies) {
    if (!groups.has(z.zone)) groups.set(z.zone, []);
    groups.get(z.zone).push(z);
  }
  return [...groups].map(([from, list]) => {
    const attack = survivorsIn(state, from).length > 0;
    return { from, to: attack ? [] : nextSteps(state, list[0]), count: list.length, attack };
  });
}

export function startActivation(state, ids) {
  if (ids.length) state.zphase.passes.push(ids);
}

// Lo que va pasando en el turno de los zombis, para volver a verlo sobre el mapa.
export const record = (state, step) => state.replay?.steps.push(step);

export const zombiesBusy = state => state.zphase.queue.length > 0 || state.zphase.passes.length > 0;

function plan(state, ids) {
  const active = state.zombies.filter(z => ids.includes(z.id));
  if (active.some(z => state.board.zones[z.zone].alarm)) {
    state.result = 'lost';
    state.alarmed = true;
    addLog(state, 'Zombis', '¡Han llegado a la alarma! Todo el barrio se os echa encima.');
    return [];
  }
  const attacks = {}, moves = {};
  // Duro vuelve a servir en cada ataque.
  state.survivors.forEach(v => { delete v.used.tough; });
  for (const z of active) {
    if (survivorsIn(state, z.zone).length) attacks[z.zone] = (attacks[z.zone] || 0) + 1;
    else (moves[`${z.zone}|${z.type}`] ||= []).push(z);
  }
  return [
    ...Object.entries(attacks).map(([zone, count]) => ({ kind: 'attack', zone, count })),
    ...Object.values(moves).map(group => ({ kind: 'move', type: group[0].type, ids: group.map(z => z.id), from: group[0].zone, options: nextSteps(state, group[0]) })),
  ];
}

function hit(state, survivor) {
  const name = SURVIVORS.find(d => d.id === survivor.id).name;
  if (hasSkill(survivor, 'tough') && !survivor.used.tough) {
    survivor.used.tough = true;
    addLog(state, 'Zombis', `${name} aguanta un golpe sin herida.`);
    return;
  }
  if (!wound(state, survivor)) return addLog(state, 'Zombis', `El chaleco de ${name} para la herida.`);
  addLog(state, 'Zombis', `${name} recibe una herida (${survivor.wounds}/${maxWounds(survivor.id)}).`);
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
      if (!task.told) { task.told = true; record(state, { from: task.zone, to: [], attack: true, text: `${task.count} zombi(s) atacan en ${label(task.zone)}.` }); }
      const victims = survivorsIn(state, task.zone);
      const followers = victims.flatMap(v => companionsOf(state, v.id).map(c => `c:${c.id}`));
      if (victims.length + followers.length > 1) {
        state.pending = { kind: 'wounds', options: [...victims.map(v => v.id), ...followers], count: task.count, ctx: { zone: task.zone } };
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
    record(state, { from: task.from, to: [...options], text: `${ids.length} ${ZOMBIES[type].name}(es) avanzan de ${label(task.from)} a ${options.map(label).join(' y ')}.` });
    if (options.length === 1 || !share) addLog(state, 'Zombis', `Avanzan ${ids.length} ${ZOMBIES[type].name}(es) de ${label(task.from)} a ${label(options[0])}.`);
    if (rest.length) state.pending = { kind: 'split', options: [...options], count: rest.length, ctx: { ids: rest } };
  }
}

export function resolveWounds(state, choice) {
  const p = state.pending;
  if (p?.kind !== 'wounds' || !p.options.includes(choice)) return false;
  if (choice.startsWith('c:')) {
    loseCompanion(state, choice);
    addLog(state, 'Zombis', `${SURVIVORS.find(d => d.id === state.lostCompanion).name} cae.`);
  } else hit(state, getSurvivor(state, choice));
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

// Provocar: una activación extra hacia quien provoca, ignorando a los demás.
export function taunt(state, id, targetZone) {
  const s = getSurvivor(state, id);
  if (!hasSkill(s, 'taunt') || s.used.taunt) return fail('No puedes provocar ahora.');
  const dist = distancesFrom(state.board, s.zone);
  const far = dist.get(targetZone);
  if (!zombiesIn(state, targetZone).length || !far || far > 2) return fail('No hay zombis a los que provocar ahí.');
  const closer = from => neighbors(state.board, from).find(n => (!n.edge.door || n.edge.open) && dist.get(n.id) === dist.get(from) - 1)?.id;
  if (!closer(targetZone)) return fail('No hay paso hasta esa zona.');
  delete s.used.tough;
  for (const z of zombiesIn(state, targetZone)) {
    for (let action = z.type === 'runner' ? 2 : 1; action > 0 && !state.result; action--) {
      if (z.zone === s.zone) hit(state, s);
      else z.zone = closer(z.zone);
    }
  }
  s.used.taunt = true;
  return ok();
}
