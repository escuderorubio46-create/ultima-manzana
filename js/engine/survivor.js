import { neighbors } from './map.js';
import { WEAPONS, EPIC, THRESHOLDS, MISSIONS, ZOMBIES, SURVIVORS } from './content.js';
import { getSurvivor } from './state.js';

export const ok = extra => ({ ok: true, ...extra });
export const fail = error => ({ ok: false, error });
// Las habilidades propias y las que presta un acompañante.
export const hasSkill = (s, key) => Boolean(s.skills?.includes(key) || s.extra?.includes(key));
export const backSlots = s => (hasSkill(s, 'hoard') ? 5 : 3);
export const companionsOf = (state, id) => (state.companions || []).filter(c => c.leader === id);
// Quién puede recibir los fallos de un disparo a esa zona.
export function exposed(state, shooterId, zone) {
  const there = state.survivors.filter(v => !v.escaped && v.zone === zone);
  return [...there.filter(v => v.id !== shooterId && !hasSkill(v, 'lowProfile')).map(v => v.id),
    ...there.flatMap(v => companionsOf(state, v.id).map(c => `c:${c.id}`))];
}
export function loseCompanion(state, key) {
  state.lostCompanion = key.slice(2);
  state.result = 'lost';
}
// Si ese disparo puede herir a alguien, para avisar antes.
export function canStray(state, shooterId, slot, zone) {
  const s = getSurvivor(state, shooterId);
  const sniper = WEAPONS[s.hands[slot]?.key]?.sniper || hasSkill(s, 'sniper') || (zone === s.zone && hasSkill(s, 'pointBlank'));
  return !sniper && !hasSkill(s, 'steadyHand') && exposed(state, shooterId, zone).length > 0;
}
function lead(state) {
  for (const s of state.survivors) s.extra = companionsOf(state, s.id).map(c => SURVIVORS.find(d => d.id === c.id).skill);
}
// El vecino rescatado es un personaje que no juega: se elige entre los que no están en el equipo.
function rally(state, s) {
  const taken = [...state.survivors, ...state.companions].map(v => v.id);
  const free = SURVIVORS.filter(d => !taken.includes(d.id));
  if (!free.length) return;
  state.companions.push({ id: free[(state.round + state.companions.length) % free.length].id, leader: s.id });
  lead(state);
}
export const zombiesIn = (state, zone) => state.zombies.filter(z => z.zone === zone);
export const addNoise = (state, zone) => { state.noise[zone] = (state.noise[zone] || 0) + 1; };
// Los objetos que no son armas funcionan desde cualquier hueco.
export const hasItem = (s, key) => [...s.hands, ...s.backpack].some(c => c.key === key);
const NO_ACTIONS = 'No quedan acciones suficientes.';
export const carOf = (state, id) => state.cars.find(c => c.riders.includes(id));
const IN_CAR = 'Primero baja del coche.';
const carHere = (state, s, type) => state.cars.find(c => c.zone === s.zone && c.type === type);

export function move(state, id, path) {
  const s = getSurvivor(state, id);
  if (carOf(state, id)) return fail(IN_CAR);
  if (!Array.isArray(path) || !path.length) return fail('Elige una zona.');
  const far = path.length > 1;
  const can = (k, max) => hasSkill(s, k) && !s.used[k] && path.length <= max;
  // Cómo se recorre: la Carga es gratis con 1 o 2 zonas; si no, para 2 o más, primero lo que no se gasta.
  const how = can('charge', 2) && zombiesIn(state, path.at(-1)).length ? 'charge'
    : !far ? null : hasSkill(s, 'stride') && path.length === 2 ? 'stride' : can('jump', 2) ? 'jump' : can('sprint', 3) ? 'sprint' : false;
  if (how === false) return fail('No puedes correr tanto.');
  // Los niños se escabullen en un movimiento de una zona, una vez por turno.
  // Zapatillas y bote de humo valen como Escabullirse.
  const evades = hasSkill(s, 'slip') || hasItem(s, 'boots') || Boolean(s.used.smoke);
  const sneak = !far && !evades && SURVIVORS.find(d => d.id === id).kid && !s.used.sneak && zombiesIn(state, s.zone).length > 0;
  const escapeStep = !far && s.freeStep;
  const slip = evades || sneak || escapeStep;
  let at = s.zone;
  for (let i = 0; i < path.length; i++) {
    const n = neighbors(state.board, at).find(x => x.id === path[i]);
    if (!n || (n.edge.door && !n.edge.open)) return fail('No hay paso hasta esa zona.');
    at = path[i];
    if (!slip && how !== 'jump' && i < path.length - 1 && zombiesIn(state, at).length) return fail('Los zombis cortan la carrera.');
  }
  const free = escapeStep || (!far && hasSkill(s, 'freeMove') && !s.used.freeMove);
  const cost = (free || how === 'charge' ? 0 : 1) + (slip ? 0 : zombiesIn(state, s.zone).length);
  if (s.actionsLeft < cost) return fail(NO_ACTIONS);
  s.actionsLeft -= cost;
  if (free && !escapeStep && how !== 'charge') s.used.freeMove = true;
  s.freeStep = false;
  if (how && how !== 'stride' && (far || how === 'charge')) s.used[how] = true;
  if (sneak) s.used.sneak = true;
  s.zone = at;
  return ok();
}

export function openDoor(state, id, targetZoneId) {
  const s = getSurvivor(state, id);
  const n = neighbors(state.board, s.zone).find(x => x.id === targetZoneId);
  if (carOf(state, id)) return fail(IN_CAR);
  if (!n || !n.edge.door || n.edge.open || n.edge.barred) return fail('No hay una puerta cerrada ahí.');
  if (n.edge.lock && !state.activeColors.includes(n.edge.lock)) return fail('Esa puerta verde se abre al conseguir el objetivo verde.');
  const openers = s.hands.filter(c => WEAPONS[c.key]?.opens);
  const breakIn = hasSkill(s, 'breakIn');
  const pick = !openers.length && !breakIn && hasItem(s, 'lockpick');
  if (!openers.length && !breakIn && !pick) return fail('Necesitas en las manos algo que abra puertas.');
  const free = breakIn && !s.used.breakIn;
  if (!free && s.actionsLeft < 1) return fail(NO_ACTIONS);
  if (free) s.used.breakIn = true; else s.actionsLeft--;
  n.edge.open = true;
  // Para que suene según con qué se ha abierto: manda la herramienta silenciosa si hay varias.
  const tool = pick ? 'lockpick' : (openers.find(c => !WEAPONS[c.key].noisyDoor) || openers[0])?.key;
  n.edge.how = tool === 'lockpick' ? 'ganzua' : ['axe', 'hammer', 'mazo'].includes(tool) ? 'hacha' : ['chainsaw', 'cutter'].includes(tool) ? 'sierra' : 'palanca';
  if (pick) {
    const list = s.hands.some(c => c.key === 'lockpick') ? s.hands : s.backpack;
    discard(state, list.splice(list.findIndex(c => c.key === 'lockpick'), 1));
  } else if (!breakIn && !hasItem(s, 'oil') && openers.every(c => WEAPONS[c.key].noisyDoor)) addNoise(state, s.zone);
  const inside = [state.board.zones[targetZoneId], state.board.zones[s.zone]].find(z => z.room);
  const room = inside.building || inside.room;
  if (state.openedRooms.includes(room)) return ok();
  state.openedRooms.push(room);
  return ok({ openedRoom: room });
}

// El equipo inicial y las armas especiales no vuelven al mazo.
export function discard(state, cards) {
  state.decks.equipmentDiscard.push(...cards.filter(c => !/^s\d/.test(c.id) && !EPIC.includes(c.key)));
}

// Un ¡Aaahh! trae un caminante; sin miniaturas, los que hay se activan.
function scream(state, zone) {
  const walkers = state.zombies.filter(z => z.type === 'walker');
  if (walkers.length < ZOMBIES.walker.reserve) state.zombies.push({ id: `z${++state.nextId}`, type: 'walker', zone });
  else state.zphase.passes.push(walkers.map(z => z.id));
}

// Taparse la nariz: carta del mazo de equipo, sin contar como búsqueda.
export function sniff(state, s, rng) {
  const card = drawCard(state.decks.equipment, state.decks.equipmentDiscard, rng);
  if (!card) return;
  announce(state, { kind: 'find', key: card.key, who: s.id });
  if (card.key === 'aaahh') { state.decks.equipmentDiscard.push(card); scream(state, s.zone); return; }
  stow(s, card);
  s.freeReorg = true;
}

// Carta de arriba de las cajas de armas; si sale un ¡Aaahh!, grita y no da nada.
function drawEpic(state, s) {
  const card = state.decks.epic.pop();
  if (!card) return null;
  announce(state, { kind: 'find', key: card.key, who: s.id });
  if (card.key === 'aaahh') { scream(state, s.zone); return null; }
  stow(s, card);
  s.freeReorg = true;
  return card;
}

// Cartas a la vista de toda la mesa: apariciones y hallazgos.
export function announce(state, entry) {
  state.shown = [...state.shown || [], { n: (state.shown?.at(-1)?.n || 0) + 1, ...entry }].slice(-12);
}

export function drawCard(deck, discard, rng) {
  if (!deck.length) deck.push(...rng.shuffle(discard.splice(0)));
  return deck.pop();
}

function stow(s, card) {
  if (s.hands.length < 2) s.hands.push(card);
  else if (s.backpack.length < backSlots(s)) s.backpack.push(card);
  else s.found.push(card);
}

export function search(state, id, rng) {
  const s = getSurvivor(state, id);
  const zone = state.board.zones[s.zone];
  const police = zone.kind !== 'building' && carHere(state, s, 'police');
  if (zone.kind !== 'building' && !police && !hasSkill(s, 'scavenger')) return fail('Solo se busca en edificios o en un coche de policía.');
  if (zombiesIn(state, s.zone).length) return fail('No puedes buscar con zombis delante.');
  if (s.searched && !hasSkill(s, 'searchAgain')) return fail('Ya has buscado este turno.');
  const free = hasSkill(s, 'freeSearch') && !s.used.freeSearch;
  if (!free && s.actionsLeft < 1) return fail(NO_ACTIONS);
  if (free) s.used.freeSearch = true; else s.actionsLeft--;
  s.searched = true;
  state.stats[s.id].searches++;
  const draws = hasItem(s, 'flashlight') ? 2 : 1;
  const found = [];
  let kept = 0;
  // En el coche de policía se roba hasta que sale un arma; lo demás se descarta.
  for (let i = 0; police ? kept < draws && i < 60 : i < draws; i++) {
    const card = drawCard(state.decks.equipment, state.decks.equipmentDiscard, rng);
    if (!card) break;
    found.push(card.key);
    if (card.key === 'aaahh') {
      state.decks.equipmentDiscard.push(card);
      scream(state, s.zone);
      break;
    }
    if (police && !WEAPONS[card.key]) { discard(state, [card]); continue; }
    stow(s, card);
    kept++;
    // Parejas: de un arma dual se toma también la otra copia del mazo, y se baraja.
    if (hasSkill(s, 'matched') && WEAPONS[card.key]?.dual) {
      const twin = state.decks.equipment.findIndex(c => c.key === card.key);
      if (twin >= 0) {
        stow(s, state.decks.equipment.splice(twin, 1)[0]);
        found.push(card.key);
        rng.shuffle(state.decks.equipment);
      }
    }
  }
  s.freeReorg = true;
  for (const key of found) announce(state, { kind: 'find', key, who: s.id });
  return ok({ found });
}

// Premio del objetivo secundario: un arma especial a quien menos carga.
export function reward(state) {
  const load = s => s.hands.length + s.backpack.length;
  const s = state.survivors.filter(v => !v.escaped).sort((a, b) => load(a) - load(b))[0];
  let card = null;
  while (!card && state.decks.epic.length) card = drawEpic(state, s);
  return { s, key: card?.key };
}

export function reorganize(state, id, { hands = [], backpack = [] } = {}) {
  const s = getSurvivor(state, id);
  if (hands.length > 2 || backpack.length > backSlots(s)) return fail(`Caben 2 cartas en las manos y ${backSlots(s)} en la mochila.`);
  const all = [...s.hands, ...s.backpack, ...s.found];
  const ids = [...hands, ...backpack];
  if (new Set(ids).size !== ids.length || ids.some(i => !all.some(c => c.id === i))) return fail('Esas cartas no son tuyas.');
  // Tirar cartas sin mover las demás no cuesta nada.
  const onlyDrops = !s.found.length && hands.every(i => s.hands.some(c => c.id === i)) && backpack.every(i => s.backpack.some(c => c.id === i));
  if (onlyDrops) {
    // Sigue disponible la reorganización gratis.
  } else if (s.freeReorg) s.freeReorg = false;
  else {
    if (s.actionsLeft < 1) return fail(NO_ACTIONS);
    s.actionsLeft--;
  }
  const pick = i => all.find(c => c.id === i);
  discard(state, all.filter(c => !ids.includes(c.id)));
  s.hands = hands.map(pick);
  s.backpack = backpack.map(pick);
  s.found = [];
  return ok();
}

export function trade(state, id, otherId, { give = [], take = [] } = {}) {
  const s = getSurvivor(state, id), o = getSurvivor(state, otherId);
  if (!o || o === s || o.escaped || o.zone !== s.zone) return fail('Tenéis que estar en la misma zona.');
  const unique = list => Array.isArray(list) && new Set(list).size === list.length;
  if (!unique(give) || !unique(take)) return fail('Esas cartas no están disponibles.');
  // Las fichas de acompañante (c:) y de herramienta (t:) se intercambian como cartas, sin ocupar hueco.
  const owns = (p, i) => (i.startsWith('c:') ? companionsOf(state, p.id).some(c => `c:${c.id}` === i)
    : i.startsWith('t:') ? /^t:[1-9]\d*$/.test(i) && Number(i.slice(2)) <= (p.tools || 0)
    : [...p.hands, ...p.backpack].some(c => c.id === i));
  if (!give.every(i => owns(s, i)) || !take.every(i => owns(o, i))) return fail('Esas cartas no están disponibles.');
  const cards = list => list.filter(i => !/^[ct]:/.test(i));
  const tools = list => list.filter(i => i.startsWith('t:')).length;
  const count = p => p.hands.length + p.backpack.length;
  const room = p => 2 + backSlots(p);
  if (count(s) - cards(give).length + cards(take).length > room(s) || count(o) - cards(take).length + cards(give).length > room(o)) return fail('No cabe.');
  if (s.actionsLeft < 1) return fail(NO_ACTIONS);
  s.actionsLeft--;
  const extract = (p, ids) => cards(ids).map(i => {
    const list = p.hands.some(c => c.id === i) ? p.hands : p.backpack;
    return list.splice(list.findIndex(c => c.id === i), 1)[0];
  });
  const given = extract(s, give), taken = extract(o, take);
  const moved = tools(give) - tools(take);
  if (moved) { s.tools = (s.tools || 0) - moved; o.tools = (o.tools || 0) + moved; }
  taken.forEach(c => stow(s, c));
  given.forEach(c => stow(o, c));
  for (const [list, to] of [[give, o], [take, s]]) {
    for (const c of state.companions || []) if (list.includes(`c:${c.id}`)) c.leader = to.id;
  }
  lead(state);
  s.freeReorg = o.freeReorg = true;
  return ok();
}

export function gainXp(state, id, amount) {
  const s = getSurvivor(state, id);
  const before = s.xp;
  s.xp += amount;
  const crossed = level => before < THRESHOLDS[level] && s.xp >= THRESHOLDS[level];
  const name = SURVIVORS.find(d => d.id === id).name;
  const up = text => addLog(state, 'Nivel', `${name} llega a ${text}.`);
  if (crossed('yellow')) { s.skills.push('action'); s.actionsLeft++; up(`${THRESHOLDS.yellow} puntos: gana 1 acción`); }
  for (const [level, colour] of [['orange', 'naranja'], ['red', 'rojo']]) {
    if (!crossed(level)) continue;
    state.skillQueue.push({ survivorId: id, level });
    up(`${THRESHOLDS[level]} puntos: elige habilidad ${colour}`);
  }
  if (!state.options?.ultrared) return;
  // Pasado el rojo el marcador vuelve a empezar: naranja y rojo dan otra habilidad.
  for (let lap = 1; lap * THRESHOLDS.red < s.xp; lap++) {
    for (const level of ['orange', 'red']) {
      const mark = lap * THRESHOLDS.red + THRESHOLDS[level];
      if (before < mark && s.xp >= mark) state.skillQueue.push({ survivorId: id, level });
    }
  }
}

export function takeObjective(state, id, rng) {
  const s = getSurvivor(state, id);
  const zone = state.board.zones[s.zone];
  const car = !zone.objective && state.cars.find(c => c.zone === s.zone && c.crate);
  if (!zone.objective && !car) return fail('Aquí no hay objetivo.');
  if (zone.objective && MISSIONS[state.mission].clear && zone.objective !== 'crate' && zombiesIn(state, s.zone).length) return fail('Primero hay que limpiar de zombis.');
  if (s.actionsLeft < 1) return fail(NO_ACTIONS);
  s.actionsLeft--;
  if (car || zone.objective === 'crate') {
    drawEpic(state, s);
    state.crates++;
  } else {
    if (zone.objective !== 'objective') state.collected++;
    if (zone.objective === 'civilian') rally(state, s);
    // Las fichas de herramientas las lleva quien las coge, sin ocupar hueco.
    if (zone.objective === 'tools') s.tools = (s.tools || 0) + 1;
    gainXp(state, id, 5);
  }
  const tally = state.stats?.[id];
  if (tally) tally.boxes = (tally.boxes || 0) + 1;
  if (car) car.crate = false;
  else {
    if (zone.color) { state.activeColors.push(zone.color); delete zone.color; }
    zone.objective = null;
  }
  return ok();
}

export function shove(state, id, targetZone) {
  const s = getSurvivor(state, id);
  if (!hasSkill(s, 'shove') || s.used.shove) return fail('No puedes empujar ahora.');
  const n = neighbors(state.board, s.zone).find(x => x.id === targetZone);
  if (!n || (n.edge.door && !n.edge.open)) return fail('No hay paso hasta esa zona.');
  const here = zombiesIn(state, s.zone);
  if (!here.length) return fail('No hay zombis en tu zona.');
  here.forEach(z => { z.zone = targetZone; });
  s.used.shove = true;
  return ok();
}

export function lifesaver(state, id, targetZone) {
  const s = getSurvivor(state, id);
  if (!hasSkill(s, 'lifesaver') || s.used.lifesaver) return fail('No puedes rescatar ahora.');
  const n = neighbors(state.board, s.zone).find(x => x.id === targetZone);
  if (!n || (n.edge.door && !n.edge.open)) return fail('No hay paso hasta esa zona.');
  const trapped = state.survivors.filter(v => v.zone === targetZone && !v.escaped && !carOf(state, v.id));
  if (!trapped.length || !zombiesIn(state, targetZone).length) return fail('Ahí no hay nadie en apuros.');
  trapped.forEach(v => { v.zone = s.zone; });
  s.used.lifesaver = true;
  return ok();
}

export function changeSeat(state, id) {
  const s = getSurvivor(state, id);
  const car = carOf(state, id);
  if (!car || car.riders[0] === id) return fail('Ya vas al volante o no vas en coche.');
  if (s.actionsLeft < 1) return fail(NO_ACTIONS);
  s.actionsLeft--;
  car.riders.splice(car.riders.indexOf(id), 1);
  car.riders.unshift(id);
  return ok();
}

export function neutralize(state, id) {
  const s = getSurvivor(state, id);
  const zone = state.board.zones[s.zone];
  if (!MISSIONS[state.mission].neutralize || !zone.spawn) return fail('Aquí no hay una entrada que cerrar.');
  if (zombiesIn(state, s.zone).length) return fail('Primero hay que limpiar de zombis.');
  if (s.actionsLeft < 1) return fail(NO_ACTIONS);
  s.actionsLeft--;
  delete zone.spawn;
  return ok();
}

export function barricade(state, id, targetZone) {
  const s = getSurvivor(state, id);
  const n = neighbors(state.board, s.zone).find(x => x.id === targetZone);
  if (!n?.edge.broken || n.edge.barred) return fail('Ahí no hay una puerta rota.');
  if (!(s.tools > 0)) return fail('Necesitas llevar una herramienta.');
  if (zombiesIn(state, s.zone).length) return fail('Primero hay que limpiar de zombis.');
  if (s.actionsLeft < 1) return fail(NO_ACTIONS);
  s.actionsLeft--;
  s.tools--;
  Object.assign(n.edge, { open: false, barred: true });
  return ok();
}

// Recargar cuesta 1 acción y vale para las dos armas de las manos.
export function reload(state, id) {
  const s = getSurvivor(state, id);
  const empty = s.hands.filter(c => c.spent);
  if (!empty.length) return fail('No hay nada que recargar.');
  if (s.actionsLeft < 1) return fail(NO_ACTIONS);
  s.actionsLeft--;
  empty.forEach(c => delete c.spent);
  return ok();
}

export function makeNoise(state, id) {
  const s = getSurvivor(state, id);
  if (s.actionsLeft < 1) return fail(NO_ACTIONS);
  s.actionsLeft--;
  addNoise(state, s.zone);
  return ok();
}

export const label = id => { const [x, y] = id.split(',').map(Number); return `${String.fromCharCode(65 + x)}${y + 1}`; };
export const addLog = (state, who, text) => state.log.push({ round: state.round, who, text });

export function boardCar(state, id) {
  const s = getSurvivor(state, id);
  const seats = id => 1 + companionsOf(state, id).length;
  const car = state.cars.find(c => c.zone === s.zone && c.riders.reduce((n, r) => n + seats(r), 0) + seats(id) <= 4);
  if (carOf(state, id) || !car) return fail('No hay un coche con sitio aquí.');
  if (zombiesIn(state, s.zone).length) return fail('No puedes subir con zombis en la zona.');
  if (s.actionsLeft < 1) return fail(NO_ACTIONS);
  s.actionsLeft--;
  car.riders.push(id);
  return ok();
}

export function leaveCar(state, id) {
  const s = getSurvivor(state, id);
  const car = carOf(state, id);
  if (!car) return fail('No vas en ningún coche.');
  if (s.actionsLeft < 1) return fail(NO_ACTIONS);
  s.actionsLeft--;
  car.riders.splice(car.riders.indexOf(id), 1);
  return ok();
}

// Por qué no puede irse todavía por la salida, o null si puede.
export function noEscape(state, s) {
  const mission = MISSIONS[state.mission];
  if (!mission.escape || !state.board.zones[s.zone].exit) return 'Aquí no hay salida.';
  if (carOf(state, s.id)) return IN_CAR;
  if (zombiesIn(state, s.zone).length) return 'No puedes escapar con zombis en la zona.';
  const carried = state.survivors.flatMap(v => [...v.hands, ...v.backpack]).filter(c => c.key === mission.objective).length;
  const got = mission.cards ? carried : mission.crates ? state.crates : state.collected;
  return got < mission.count ? 'Antes hay que cumplir la misión.' : null;
}

// Con lo de la misión ya conseguido, cada uno puede irse por la salida al terminar su turno.
export function escape(state, id) {
  const s = getSurvivor(state, id);
  const why = noEscape(state, s);
  if (why) return fail(why);
  Object.assign(s, { escaped: true, done: true, actionsLeft: 0 });
  return ok();
}
