import { neighbors } from './map.js';
import { WEAPONS, EPIC, THRESHOLDS } from './content.js';
import { getSurvivor } from './state.js';

export const ok = extra => ({ ok: true, ...extra });
export const fail = error => ({ ok: false, error });
export const hasSkill = (s, key) => s.skills.includes(key);
export const zombiesIn = (state, zone) => state.zombies.filter(z => z.zone === zone);
export const addNoise = (state, zone) => { state.noise[zone] = (state.noise[zone] || 0) + 1; };
const NO_ACTIONS = 'No quedan acciones suficientes.';
export const carOf = (state, id) => state.cars.find(c => c.riders.includes(id));
const IN_CAR = 'Primero baja del coche.';
const carHere = (state, s, type) => state.cars.find(c => c.zone === s.zone && c.type === type);

export function move(state, id, path) {
  const s = getSurvivor(state, id);
  if (carOf(state, id)) return fail(IN_CAR);
  if (!Array.isArray(path) || !path.length) return fail('Elige una zona.');
  const sprint = path.length > 1;
  if (sprint && (!hasSkill(s, 'sprint') || s.used.sprint || path.length > 3)) return fail('No puedes correr tanto.');
  const slip = hasSkill(s, 'slip');
  let at = s.zone;
  for (let i = 0; i < path.length; i++) {
    const n = neighbors(state.board, at).find(x => x.id === path[i]);
    if (!n || (n.edge.door && !n.edge.open)) return fail('No hay paso hasta esa zona.');
    at = path[i];
    if (!slip && i < path.length - 1 && zombiesIn(state, at).length) return fail('Los zombis cortan la carrera.');
  }
  const free = !sprint && hasSkill(s, 'freeMove') && !s.used.freeMove;
  const cost = (free ? 0 : 1) + (slip ? 0 : zombiesIn(state, s.zone).length);
  if (s.actionsLeft < cost) return fail(NO_ACTIONS);
  s.actionsLeft -= cost;
  if (free) s.used.freeMove = true;
  if (sprint) s.used.sprint = true;
  s.zone = at;
  return ok();
}

export function openDoor(state, id, targetZoneId) {
  const s = getSurvivor(state, id);
  const n = neighbors(state.board, s.zone).find(x => x.id === targetZoneId);
  if (carOf(state, id)) return fail(IN_CAR);
  if (!n || !n.edge.door || n.edge.open) return fail('No hay una puerta cerrada ahí.');
  if (n.edge.lock && !state.activeColors.includes(n.edge.lock)) return fail('Esa puerta verde se abre al conseguir el objetivo verde.');
  const openers = s.hands.filter(c => WEAPONS[c.key]?.opens);
  if (!openers.length) return fail('Necesitas en las manos algo que abra puertas.');
  if (s.actionsLeft < 1) return fail(NO_ACTIONS);
  s.actionsLeft--;
  n.edge.open = true;
  if (openers.every(c => WEAPONS[c.key].noisy)) addNoise(state, s.zone);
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

export function drawCard(deck, discard, rng) {
  if (!deck.length) deck.push(...rng.shuffle(discard.splice(0)));
  return deck.pop();
}

function stow(s, card) {
  if (s.hands.length < 2) s.hands.push(card);
  else if (s.backpack.length < 3) s.backpack.push(card);
  else s.found.push(card);
}

export function search(state, id, rng) {
  const s = getSurvivor(state, id);
  const zone = state.board.zones[s.zone];
  const police = zone.kind !== 'building' && carHere(state, s, 'police');
  if (zone.kind !== 'building' && !police) return fail('Solo se busca en edificios o en un coche de policía.');
  if (zombiesIn(state, s.zone).length) return fail('No puedes buscar con zombis delante.');
  if (s.searched) return fail('Ya has buscado este turno.');
  const free = hasSkill(s, 'freeSearch') && !s.used.freeSearch;
  if (!free && s.actionsLeft < 1) return fail(NO_ACTIONS);
  if (free) s.used.freeSearch = true; else s.actionsLeft--;
  s.searched = true;
  const draws = s.hands.some(c => c.key === 'flashlight') ? 2 : 1;
  const found = [];
  let kept = 0;
  // En el coche de policía se roba hasta que sale un arma; lo demás se descarta.
  for (let i = 0; police ? !kept && i < 40 : i < draws; i++) {
    const card = drawCard(state.decks.equipment, state.decks.equipmentDiscard, rng);
    if (!card) break;
    found.push(card.key);
    if (card.key === 'aaahh') {
      state.decks.equipmentDiscard.push(card);
      state.zombies.push({ id: `z${++state.nextId}`, type: 'walker', zone: s.zone });
      break;
    }
    if (police && !WEAPONS[card.key]) { discard(state, [card]); continue; }
    stow(s, card);
    kept++;
  }
  s.freeReorg = true;
  return ok({ found });
}

export function reorganize(state, id, { hands = [], backpack = [] } = {}) {
  const s = getSurvivor(state, id);
  if (hands.length > 2 || backpack.length > 3) return fail('Caben 2 cartas en las manos y 3 en la mochila.');
  const all = [...s.hands, ...s.backpack, ...s.found];
  const ids = [...hands, ...backpack];
  if (new Set(ids).size !== ids.length || ids.some(i => !all.some(c => c.id === i))) return fail('Esas cartas no son tuyas.');
  if (!s.freeReorg && s.actionsLeft < 1) return fail(NO_ACTIONS);
  if (s.freeReorg) s.freeReorg = false; else s.actionsLeft--;
  const pick = i => all.find(c => c.id === i);
  discard(state, all.filter(c => !ids.includes(c.id)));
  s.hands = hands.map(pick);
  s.backpack = backpack.map(pick);
  s.found = [];
  return ok();
}

export function trade(state, id, otherId, { give = [], take = [] } = {}) {
  const s = getSurvivor(state, id), o = getSurvivor(state, otherId);
  if (!o || o === s || o.zone !== s.zone) return fail('Tenéis que estar en la misma zona.');
  const unique = list => Array.isArray(list) && new Set(list).size === list.length;
  if (!unique(give) || !unique(take)) return fail('Esas cartas no están disponibles.');
  const owns = (p, i) => [...p.hands, ...p.backpack].some(c => c.id === i);
  if (!give.every(i => owns(s, i)) || !take.every(i => owns(o, i))) return fail('Esas cartas no están disponibles.');
  const count = p => p.hands.length + p.backpack.length;
  if (count(s) - give.length + take.length > 5 || count(o) - take.length + give.length > 5) return fail('No cabe.');
  if (s.actionsLeft < 1) return fail(NO_ACTIONS);
  s.actionsLeft--;
  const extract = (p, ids) => ids.map(i => {
    const list = p.hands.some(c => c.id === i) ? p.hands : p.backpack;
    return list.splice(list.findIndex(c => c.id === i), 1)[0];
  });
  const given = extract(s, give), taken = extract(o, take);
  taken.forEach(c => stow(s, c));
  given.forEach(c => stow(o, c));
  return ok();
}

export function gainXp(state, id, amount) {
  const s = getSurvivor(state, id);
  const before = s.xp;
  s.xp += amount;
  const crossed = level => before < THRESHOLDS[level] && s.xp >= THRESHOLDS[level];
  if (crossed('yellow')) { s.skills.push('action'); s.actionsLeft++; }
  for (const level of ['orange', 'red']) if (crossed(level)) state.skillQueue.push({ survivorId: id, level });
}

export function takeObjective(state, id, rng) {
  const s = getSurvivor(state, id);
  const zone = state.board.zones[s.zone];
  const car = !zone.objective && state.cars.find(c => c.zone === s.zone && c.crate);
  if (!zone.objective && !car) return fail('Aquí no hay objetivo.');
  if (s.actionsLeft < 1) return fail(NO_ACTIONS);
  s.actionsLeft--;
  if (car || zone.objective === 'crate') {
    const taken = [...state.survivors.flatMap(v => [...v.hands, ...v.backpack, ...v.found])].map(c => c.key);
    const free = EPIC.filter(k => !taken.includes(k));
    const pool = free.length ? free : EPIC;
    stow(s, { id: `c${++state.nextId}`, key: pool[Math.floor(rng.next() * pool.length)] });
    s.freeReorg = true;
  } else state.collected++;
  if (car) car.crate = false;
  else {
    if (zone.color) { state.activeColors.push(zone.color); delete zone.color; }
    zone.objective = null;
  }
  gainXp(state, id, 5);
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
  const car = state.cars.find(c => c.zone === s.zone && c.riders.length < 4);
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
