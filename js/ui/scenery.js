// Decorado propio visto desde arriba, en una zona de 90x90. Solo adorno: no afecta a las reglas.
const INK = '#14161a';
const r = (x, y, width, height, fill, rx = 2, extra = {}) => ['rect', { x, y, width, height, rx, fill, stroke: INK, 'stroke-width': 1, ...extra }];
const c = (cx, cy, radius, fill, extra = {}) => ['circle', { cx, cy, r: radius, fill, ...extra }];
const p = (d, fill = 'none', stroke = 'none', width = 1) => ['path', { d, fill, stroke, 'stroke-width': width }];

const car = body => [r(20, 30, 50, 26, body, 9), r(32, 33, 24, 20, '#1d2630', 4), r(58, 35, 6, 16, '#8fb3c9', 2),
  r(27, 26, 10, 5, INK), r(55, 26, 10, 5, INK), r(27, 55, 10, 5, INK), r(55, 55, 10, 5, INK), p('M22 36 L27 40 L23 45', 'none', '#111', 1.5)];

export const DECOR = {
  // calle
  redCar: car('#8d3b32'),
  blueCar: car('#3f5f86'),
  policeCar: [...car('#d9dde2'), r(38, 39, 4, 8, '#d9534f'), r(46, 39, 4, 8, '#3f7fd9')],
  manhole: [c(45, 45, 14, '#2b2f35', { stroke: '#6a7079', 'stroke-width': 2 }), p('M36 40 H54 M34 45 H56 M36 50 H54', 'none', '#565c66', 2)],
  blood: [p('M30 52 C24 40 40 34 46 42 C54 30 68 44 58 52 C66 66 46 66 44 58 C34 68 24 60 30 52 Z', '#6e1414'), c(68, 60, 4, '#6e1414'), c(24, 36, 3, '#6e1414'), c(72, 34, 2, '#6e1414')],
  barrels: [c(34, 40, 11, '#8a5a2b', { stroke: INK }), c(34, 40, 6, '#6b4320'), c(54, 50, 11, '#4d6b3a', { stroke: INK }), c(54, 50, 6, '#3a522c')],
  rubble: [p('M24 58 L32 42 L42 52 L48 40 L60 56 L68 50 L72 62 L30 66 Z', '#6b665e', INK), p('M36 60 L44 54 L52 64 Z', '#857f74', INK)],
  lamp: [c(45, 45, 20, '#f2d24b22'), c(45, 45, 5, '#f2d24b', { stroke: INK })],
  // interiores
  bed: [r(22, 18, 38, 56, '#6b4a2b'), r(25, 21, 32, 50, '#a8b4c4'), r(29, 24, 24, 12, '#e8e6e1'), r(25, 42, 32, 29, '#7d3f52')],
  table: [r(27, 29, 36, 30, '#8a6a43', 4), r(36, 18, 16, 9, '#5f4529'), r(36, 61, 16, 9, '#5f4529'), c(40, 42, 5, '#e8e6e1'), c(52, 48, 4, '#4d9a6a')],
  sofa: [r(18, 30, 54, 30, '#4a5f7d', 8), r(24, 38, 20, 18, '#5b7396', 4), r(46, 38, 20, 18, '#5b7396', 4)],
  shelves: [r(16, 24, 58, 14, '#6b4a2b'), ...[0, 1, 2, 3, 4, 5].map(i => r(20 + i * 9, 26, 6, 10, ['#d9534f', '#4f9dde', '#e0a33a'][i % 3], 1)), r(16, 52, 58, 14, '#6b4a2b')],
  bath: [r(20, 20, 30, 50, '#d9dde2', 10), r(24, 25, 22, 40, '#8fb3c9', 8), c(64, 60, 9, '#d9dde2', { stroke: INK }), r(56, 66, 16, 8, '#d9dde2')],
  kitchen: [r(14, 16, 62, 20, '#9aa0a8'), c(28, 26, 6, '#2b2f35'), c(45, 26, 6, '#2b2f35'), r(56, 20, 15, 12, '#6e7681'), r(14, 36, 18, 34, '#9aa0a8'), c(23, 53, 6, '#c4cbd4')],
  boxes: [r(22, 40, 26, 26, '#a9763f'), r(44, 28, 22, 22, '#8a6035'), p('M22 40 L48 66 M48 40 L22 66 M44 28 L66 50', 'none', '#6b4a2b', 1.5)],
};

// Cada sala es de un tipo: un mueble principal y, como mucho, complementos a juego.
const ROOMS = [['bed', 'shelves'], ['kitchen', 'table'], ['sofa', 'table'], ['bath'], ['boxes', 'shelves', 'boxes']];
const DETAILS = ['manhole', 'lamp', 'blood', 'barrels', 'rubble'];

const hash = (x, y) => {
  let n = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) >>> 0;
};

// Pasos de cebra en los límites de zona que dan a un cruce. vertical: el límite separa dos zonas una sobre otra.
export function crossings(board) {
  const street = (x, y) => board.zones[`${x},${y}`]?.kind === 'street';
  const junction = (x, y) => (street(x - 1, y) || street(x + 1, y)) && (street(x, y - 1) || street(x, y + 1));
  const out = [];
  for (const { x, y, kind } of Object.values(board.zones)) {
    if (kind !== 'street') continue;
    for (const [dx, dy] of [[1, 0], [0, 1]])
      if (street(x + dx, y + dy) && (junction(x, y) || junction(x + dx, y + dy))) out.push({ x, y, vertical: dy === 1 });
  }
  return out;
}

// Suelo de cada sala según su mueble principal.
export const FLOORS = { bed: '#8a6a4a', kitchen: '#9a8f86', sofa: '#7d4f4a', bath: '#7f98a3', boxes: '#6f6a62' };

// Siempre el mismo decorado para el mismo mapa: Map<zoneId, {key, vertical}>.
export function decorate(board) {
  const out = new Map(), rooms = new Map();
  const road = (z, dx, dy) => board.zones[`${z.x + dx},${z.y + dy}`]?.kind === 'street';
  for (const z of Object.values(board.zones)) {
    if (z.kind === 'building') {
      if (!rooms.has(z.room)) rooms.set(z.room, []);
      rooms.get(z.room).push(z);
      continue;
    }
    const across = road(z, -1, 0) || road(z, 1, 0), along = road(z, 0, -1) || road(z, 0, 1);
    const vertical = along && !across;
    const n = hash(z.x, z.y);
    let key = null;
    if (across && along) key = null; // los cruces quedan despejados
    else if (n % 4 === 1) key = DETAILS[(n >>> 8) % DETAILS.length];
    out.set(z.id, { key, vertical });
  }
  for (const zones of rooms.values()) {
    const kind = ROOMS[hash(zones[0].x, zones[0].y) % ROOMS.length];
    zones.forEach((z, i) => out.set(z.id, { key: kind[i] || null, vertical: false, floor: FLOORS[kind[0]] }));
  }
  return out;
}
