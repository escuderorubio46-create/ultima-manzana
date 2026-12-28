import { DIFFICULTY, MISSIONS } from './content.js';

// Losetas de 3x3: calle arriba y a la izquierda, bloque de 2x2 edificado.
const TILES = [
  ['...', '.aa', '.aa'],
  ['...', '.aa', '.bb'],
  ['...', '.ab', '.ab'],
];

export function neighbors(board, id) {
  const out = [];
  for (const edge of board.edges) {
    if (edge.a === id) out.push({ id: edge.b, edge });
    else if (edge.b === id) out.push({ id: edge.a, edge });
  }
  return out;
}

export function distance(board, from, to, { ignoreDoors = false } = {}) {
  return distancesFrom(board, from, ignoreDoors).get(to) ?? Infinity;
}

export function distancesFrom(board, from, ignoreDoors = false) {
  const adj = new Map();
  for (const e of board.edges) {
    if (e.door && !e.open && !ignoreDoors) continue;
    for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) {
      if (!adj.has(a)) adj.set(a, []);
      adj.get(a).push(b);
    }
  }
  const dist = new Map([[from, 0]]), queue = [from];
  for (const id of queue) {
    for (const n of adj.get(id) || []) {
      if (!dist.has(n)) { dist.set(n, dist.get(id) + 1); queue.push(n); }
    }
  }
  return dist;
}

export function generateBoard(difficulty, mission, rng) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const board = build(DIFFICULTY[difficulty], MISSIONS[mission], rng);
    if (board) return board;
  }
  throw new Error('No se pudo generar el mapa.');
}

function build(diff, mission, rng) {
  const cols = diff.cols * 3, rows = diff.rows * 3, zones = {}, edges = [];
  // Sin girar las losetas las calles forman una cuadrícula; el espejo del mapa entero da variedad.
  const flipX = rng.next() < 0.5, flipY = rng.next() < 0.5;
  for (let ty = 0; ty < diff.rows; ty++) for (let tx = 0; tx < diff.cols; tx++) {
    const tile = TILES[Math.floor(rng.next() * TILES.length)];
    tile.forEach((row, y) => [...row].forEach((c, x) => {
      const gx = flipX ? cols - 1 - tx * 3 - x : tx * 3 + x, gy = flipY ? rows - 1 - ty * 3 - y : ty * 3 + y, street = c === '.';
      zones[`${gx},${gy}`] = { id: `${gx},${gy}`, x: gx, y: gy, kind: street ? 'street' : 'building',
        room: street ? null : `${tx}.${ty}.${c}`, building: street ? null : `${tx}.${ty}`, dark: false, objective: null, spawn: null, start: false, exit: false };
    }));
  }
  const doorsByRoom = new Map();
  for (const z of Object.values(zones)) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const n = zones[`${z.x + dx},${z.y + dy}`];
    if (!n) continue;
    if (z.room === n.room) edges.push({ a: z.id, b: n.id, door: false, open: true });
    else if (z.room && n.room && z.building === n.building) edges.push({ a: z.id, b: n.id, door: false, open: true, opening: true });
    else if (!z.room || !n.room) {
      const room = z.building || n.building;
      if (!doorsByRoom.has(room)) doorsByRoom.set(room, []);
      doorsByRoom.get(room).push({ a: z.id, b: n.id, door: true, open: false });
    }
  }
  for (const doors of doorsByRoom.values()) edges.push(...rng.shuffle(doors).slice(0, 1));

  const board = { cols, rows, zones, edges };
  const all = Object.values(zones);
  const streets = all.filter(z => z.kind === 'street');
  // Las calles deben estar conectadas entre sí: los zombis no abren puertas.
  const streetOnly = { edges: edges.filter(e => !zones[e.a].room && !zones[e.b].room) };
  const reach = distancesFrom(streetOnly, streets[0].id);
  if (reach.size !== streets.length) return null;

  const start = streets[Math.floor(rng.next() * streets.length)];
  start.start = true;
  const fromStart = distancesFrom(board, start.id, true);
  const byFar = [...streets].sort((a, b) => fromStart.get(b.id) - fromStart.get(a.id));
  const exit = byFar[0];
  exit.exit = true;
  const fromExit = distancesFrom(board, exit.id, true);
  const border = rng.shuffle(streets.filter(z => z !== start && z !== byFar[0]
    && (z.x === 0 || z.y === 0 || z.x === cols - 1 || z.y === rows - 1) && fromStart.get(z.id) >= 4 && fromExit.get(z.id) >= 3));
  if (border.length < diff.spawns) return null;
  border.slice(0, diff.spawns)
    .sort((a, b) => Math.atan2(a.y - rows / 2, a.x - cols / 2) - Math.atan2(b.y - rows / 2, b.x - cols / 2))
    .forEach((z, i) => { z.spawn = i + 1; });

  const indoor = rng.shuffle(all.filter(z => z.kind === 'building'));
  // Se oscurecen salas enteras hasta llegar a la cuota.
  let darkened = 0;
  for (const room of new Set(indoor.map(z => z.room))) {
    if (darkened >= Math.floor(indoor.length * diff.dark)) break;
    for (const z of indoor.filter(x => x.room === room)) { z.dark = true; darkened++; }
  }
  const rooms = new Set();
  const wanted = [...Array(mission.count).fill(mission.objective), 'crate', 'crate'];
  for (const z of rng.shuffle([...indoor])) {
    if (!wanted.length) break;
    if (rooms.has(z.room) || !doorsByRoom.has(z.building) || !fromStart.has(z.id)) continue;
    rooms.add(z.room);
    z.objective = wanted.shift();
  }
  if (wanted.length) return null;

  if (mission.objective) {
    const goals = all.filter(z => z.objective === mission.objective);
    goals[0].color = 'blue';
    goals[1].color = 'green';
    // La puerta verde guarda un edificio con algo dentro, nunca la propia llave.
    const vault = rng.shuffle(all.filter(z => z.objective && z.building !== goals[1].building))[0];
    if (!vault) return null;
    const door = edges.find(e => e.door && [zones[e.a], zones[e.b]].some(z => z.building === vault.building));
    door.lock = 'green';
    const extra = rng.shuffle(streets.filter(z => !z.spawn && !z.start && !z.exit && fromStart.get(z.id) >= 3 && fromExit.get(z.id) >= 3));
    if (extra.length < 2) return null;
    ['blue', 'green'].forEach((color, i) => Object.assign(extra[i], { spawn: diff.spawns + i + 1, color }));
  }

  const road = (z, dx, dy) => zones[`${z.x + dx},${z.y + dy}`]?.kind === 'street';
  const lanes = rng.shuffle(streets.filter(z => !z.spawn && !z.start && !z.exit
    && (road(z, -1, 0) || road(z, 1, 0)) !== (road(z, 0, -1) || road(z, 0, 1))));
  const types = diff.cols * diff.rows >= 9 ? ['police', 'muscle', 'police'] : ['police', 'muscle'];
  if (lanes.length < types.length) return null;
  board.cars = types.map((type, i) => ({ type, zone: lanes[i].id }));
  return board;
}
