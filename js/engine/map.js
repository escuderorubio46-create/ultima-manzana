import { DIFFICULTY, MISSIONS } from './content.js';

// Trazado de un eje: calles de 1 zona separadas por manzanas, sin dos calles seguidas.
function lane(size, widths, rng) {
  for (;;) {
    const out = [];
    let street = rng.next() < 0.5, block = 0;
    while (out.length < size) {
      if (street) out.push(null);
      else {
        const w = widths[Math.floor(rng.next() * widths.length)];
        for (let i = 0; i < w; i++) out.push(block);
        block++;
      }
      street = !street;
    }
    const streets = out.filter(v => v === null).length;
    if (out.length === size && streets >= (size > 6 ? 2 : 1) && block >= 2) return out;
  }
}

// Parte una manzana en salas rectangulares de 4 zonas como mucho.
function splitRooms(w, h, rng) {
  const grid = Array.from({ length: h }, () => Array(w).fill(0));
  let count = 0;
  const split = (x, y, width, height) => {
    const area = width * height;
    if (area <= 2 || (area <= 4 && rng.next() < 0.5)) {
      for (let j = y; j < y + height; j++) for (let i = x; i < x + width; i++) grid[j][i] = count;
      count++;
    } else if (width > height || (width === height && rng.next() < 0.5)) {
      const cut = 1 + Math.floor(rng.next() * (width - 1));
      split(x, y, cut, height);
      split(x + cut, y, width - cut, height);
    } else {
      const cut = 1 + Math.floor(rng.next() * (height - 1));
      split(x, y, width, cut);
      split(x, y + cut, width, height - cut);
    }
  };
  split(0, 0, w, h);
  return grid;
}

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
  for (let attempt = 0; attempt < 300; attempt++) {
    const board = build(DIFFICULTY[difficulty], MISSIONS[mission], rng);
    if (board) return board;
  }
  throw new Error('No se pudo generar el mapa.');
}

function build(diff, mission, rng) {
  const cols = diff.cols * 3, rows = diff.rows * 3, zones = {}, edges = [];
  // Las calles cruzan el mapa de lado a lado, así que siempre están conectadas.
  // Las manzanas pueden tener 1 de ancho, pero nunca 1 de alto: todo edificio tiene 2 zonas o más.
  const across = lane(cols, [1, 2, 3], rng), down = lane(rows, [2, 3], rng);
  const plans = new Map();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const bx = across[x], by = down[y], street = bx === null || by === null;
    const building = street ? null : `${bx}.${by}`;
    if (building && !plans.has(building))
      plans.set(building, { x, y, grid: splitRooms(across.filter(v => v === bx).length, down.filter(v => v === by).length, rng) });
    const plan = plans.get(building);
    zones[`${x},${y}`] = { id: `${x},${y}`, x, y, kind: street ? 'street' : 'building',
      room: street ? null : `${building}.${plan.grid[y - plan.y][x - plan.x]}`, building, dark: false, objective: null, spawn: null, start: false, exit: false };
  }
  const doorsByRoom = new Map(), inner = [];
  for (const z of Object.values(zones)) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const n = zones[`${z.x + dx},${z.y + dy}`];
    if (!n) continue;
    if (!z.room && !n.room) edges.push({ a: z.id, b: n.id, door: false, open: true });
    else if (z.room && n.room && z.building === n.building) inner.push({ a: z.id, b: n.id, door: false, open: true, opening: true });
    else if (!z.room || !n.room) {
      const room = z.building || n.building;
      if (!doorsByRoom.has(room)) doorsByRoom.set(room, []);
      doorsByRoom.get(room).push({ a: z.id, b: n.id, door: true, open: false });
    }
  }
  // Como en el original, cada casilla de edificio es una sala: entre ellas hay paredes con pocos pasos.
  // Primero los que hacen falta para llegar a todas y después alguno más.
  const parent = new Map();
  const root = id => { while (parent.has(id)) id = parent.get(id); return id; };
  for (const e of rng.shuffle(inner)) {
    const a = root(e.a), b = root(e.b);
    if (a !== b) { parent.set(a, b); edges.push(e); }
    else if (rng.next() < 0.25) edges.push(e);
  }
  // De una a tres puertas por casa, como en el original, en zonas distintas.
  for (const doors of doorsByRoom.values()) {
    const wanted = 1 + Math.floor(rng.next() * 3), used = new Set();
    for (const door of rng.shuffle(doors)) {
      const inside = zones[door.a].room ? door.a : door.b;
      if (used.size < wanted && !used.has(inside)) { used.add(inside); edges.push(door); }
    }
  }

  const board = { cols, rows, zones, edges };
  // Final de calle: en el borde y con la calle yendo hacia dentro.
  const road = (z, dx, dy) => zones[`${z.x + dx},${z.y + dy}`]?.kind === 'street';
  const isEnd = z => (z.x === 0 && road(z, 1, 0)) || (z.x === cols - 1 && road(z, -1, 0)) || (z.y === 0 && road(z, 0, 1)) || (z.y === rows - 1 && road(z, 0, -1));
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
    && isEnd(z) && fromStart.get(z.id) >= 4 && fromExit.get(z.id) >= 3));
  if (border.length < diff.spawns) return null;
  border.slice(0, diff.spawns)
    .sort((a, b) => Math.atan2(a.y - rows / 2, a.x - cols / 2) - Math.atan2(b.y - rows / 2, b.x - cols / 2))
    .forEach((z, i) => { z.spawn = i + 1; });

  const indoor = rng.shuffle(all.filter(z => z.kind === 'building'));
  // Se oscurecen salas enteras hasta llegar a la cuota.
  let darkened = 0;
  const darken = room => indoor.filter(x => x.room === room && !x.dark).forEach(z => { z.dark = true; darkened++; });
  // Primero una sala en cada edificio, para que en todos puedan salir zombis.
  // Como mucho 4 zonas oscuras por edificio: cada una es una carta al abrir la puerta.
  const darkIn = building => indoor.filter(z => z.building === building && z.dark).length;
  const size = room => indoor.filter(z => z.room === room).length;
  for (const building of new Set(indoor.map(z => z.building))) {
    const inside = [...new Set(indoor.filter(z => z.building === building).map(z => z.room))];
    const big = inside.find(room => size(room) >= 2);
    for (const room of big ? [big] : inside.slice(0, 2)) darken(room);
  }
  for (const room of new Set(indoor.map(z => z.room))) {
    if (darkened >= Math.floor(indoor.length * diff.dark)) break;
    if (darkIn(indoor.find(z => z.room === room).building) + size(room) <= 4) darken(room);
  }
  const rooms = new Set();
  // Como en el original, cajas objetivo y cajas de armas van marcadas. Si la misión pide cartas,
  // quedan dos cajas sueltas, la azul y la verde.
  const boxes = mission.cards ? ['objective', 'objective'] : Array(mission.objective ? mission.count : 0).fill(mission.objective);
  const wanted = [...boxes, ...Array(mission.crates || 2).fill('crate')];
  for (const z of rng.shuffle([...indoor])) {
    if (!wanted.length) break;
    if (rooms.has(z.room) || !doorsByRoom.has(z.building) || !fromStart.has(z.id)) continue;
    rooms.add(z.room);
    z.objective = wanted.shift();
  }
  if (wanted.length) return null;

  if (mission.barricade) {
    // El refugio: un edificio con dos puertas o más, que empiezan rotas.
    const doors = building => edges.filter(e => e.door && !e.lock && [zones[e.a], zones[e.b]].some(z => z.building === building));
    const shelter = rng.shuffle([...new Set(indoor.map(z => z.building))]).find(b => doors(b).length >= 2
      && !indoor.some(z => z.building === b && z.objective));
    if (!shelter) return null;
    board.shelter = shelter;
    // Tantas puertas rotas como herramientas: cada una se tapia gastando la suya.
    rng.shuffle(doors(shelter)).slice(0, mission.count).forEach(e => Object.assign(e, { open: true, broken: true }));
  }

  if (mission.objective) {
    const goals = all.filter(z => z.objective && z.objective !== 'crate');
    goals[0].color = 'blue';
    goals[1].color = 'green';
    // La puerta verde guarda un edificio entero, nunca el de la propia llave.
    const vault = rng.shuffle(indoor.filter(z => doorsByRoom.has(z.building) && z.building !== goals[1].building))[0];
    if (!vault) return null;
    for (const e of edges) if (e.door && [zones[e.a], zones[e.b]].some(z => z.building === vault.building)) e.lock = 'green';
    const extra = rng.shuffle(streets.filter(z => !z.spawn && !z.start && !z.exit && isEnd(z) && fromStart.get(z.id) >= 3 && fromExit.get(z.id) >= 3));
    if (extra.length < 2) return null;
    ['blue', 'green'].forEach((color, i) => Object.assign(extra[i], { spawn: diff.spawns + i + 1, color }));
  }

  const lanes = rng.shuffle(streets.filter(z => !z.spawn && !z.start && !z.exit
    && (road(z, -1, 0) || road(z, 1, 0)) !== (road(z, 0, -1) || road(z, 0, 1))));
  const types = diff.cols * diff.rows >= 9 ? ['police', 'muscle', 'police'] : ['police', 'muscle'];
  if (lanes.length < types.length) return null;
  board.cars = types.map((type, i) => ({ type, zone: lanes[i].id }));
  const marked = () => rng.shuffle(streets.filter(z => !z.spawn && !z.start && !z.exit && !board.cars.some(c => c.zone === z.id)
    && fromStart.get(z.id) >= 3 && board.edges.filter(e => !e.door && (e.a === z.id || e.b === z.id)).length >= 2))[0];
  if (mission.cars || mission.alarm) {
    const zone = marked();
    if (!zone) return null;
    zone[mission.cars ? 'target' : 'alarm'] = true;
  }
  return board;
}
