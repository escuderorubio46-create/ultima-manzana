// Dibujos propios en una rejilla de 24x24. Cada forma es [etiqueta, atributos].
const INK = '#14161a';
const path = (d, fill = 'none', stroke = INK, width = 1.4) => ['path', { d, fill, stroke, 'stroke-width': width, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }];
const line = (d, color, width = 2) => path(d, 'none', color, width);
const circle = (cx, cy, r, fill, stroke = INK) => ['circle', { cx, cy, r, fill, stroke, 'stroke-width': 1.2 }];
const rect = (x, y, w, h, fill, rx = 1) => ['rect', { x, y, width: w, height: h, rx, fill, stroke: INK, 'stroke-width': 1.2 }];

const SKIN = '#f1c7a0';
const person = (shirt, ...extra) => [
  path('M5 23 C5 15 8 13 12 13 C16 13 19 15 19 23 Z', shirt),
  circle(12, 8, 5.5, SKIN), circle(10, 8, 0.8, INK, 'none'), circle(14, 8, 0.8, INK, 'none'),
  ...extra,
];

const DEAD = '#8fbf5a';
const eyes = (y, dx = 2.3) => [circle(12 - dx, y, 1.3, '#fff4a3'), circle(12 + dx, y, 1.3, '#fff4a3')];

// Recortada en estilo pegatina, como las demás armas: reborde blanco, dos cañones cortos y culata serrada.
const SAWEDOFF = (() => {
  const top = 'M8 8.8 L23.8 8.8 L23.8 10.9 L8 10.9 Z', under = 'M8 10.9 L23.8 10.9 L23.8 13 L8 13 Z';
  const stock = 'M8.6 9 C6 9.2 3 11.4 0.4 15.4 L3 18.6 C4.8 16 7 14.4 10.4 13.6 Z';
  const forend = 'M13.6 13 L19.8 13 C19.8 14.4 19 15.2 17.6 15.2 L15 15.2 C14.1 14.8 13.6 14 13.6 13 Z';
  const tilt = ([tag, props]) => [tag, { ...props, transform: 'rotate(-28 12 12)' }];
  return [
    ...[top, under, stock, forend].map(d => path(d, '#fff', '#fff', 3)),
    path(stock, '#b06a30'), line('M2.6 15.8 C4.4 13.6 6 12.2 7.8 11.6', '#dc9a5c', 0.9),
    path(top, '#c3ccd8', INK, 1.1), path(under, '#8792a3', INK, 1.1),
    path('M8 8.6 L11.6 8.6 L11.6 13.8 L8 13.8 Z', '#4a515c', INK, 1.1), path(forend, '#8a5126', INK, 1.1),
    line('M22.6 9 L22.6 12.8', INK, 1), line('M8.6 14.2 C8.4 17.2 12.4 17 12 13.9', INK, 1.1),
    line('M10.2 14 L9.8 15.6', INK, 0.9),
  ].map(tilt);
})();

// Katana en el mismo estilo de pegatina: hoja curva, guarda dorada y empuñadura trenzada.
const KATANA = (() => {
  const blade = 'M8.2 14.4 C13 10.8 17.4 6.6 22.6 1.4 C21.8 6.4 16.6 12.6 10 16.6 Z';
  const grip = 'M7.4 14.6 L9.8 17 L3.8 23 L1.4 20.6 Z';
  return [
    path(blade, '#fff', '#fff', 3), path(grip, '#fff', '#fff', 3), line('M6 12.6 L11.8 18.4', '#fff', 4),
    path(blade, '#dfe6ee', INK, 1.1), line('M9.6 15 C14.2 11.6 18 8 20.8 4.4', '#98a4b3', 0.9),
    path(grip, '#2a2a31', INK, 1.1), line('M6.4 16.4 L7.8 19 M5 17.8 L6.4 20.4 M3.4 19.4 L4.8 22', '#c8382e', 0.9),
    line('M6 12.6 L11.8 18.4', INK, 3), line('M6 12.6 L11.8 18.4', '#e0b32a', 1.6),
  ];
})();

// Cartas nuevas, con el mismo reborde blanco de pegatina.
const sticker = (...parts) => [...parts.map(([tag, p]) => [tag, { ...p, fill: p.fill === 'none' ? 'none' : '#fff', stroke: '#fff', 'stroke-width': Number(p['stroke-width']) + 2.4 }]), ...parts];

export const ART = {
  boots: sticker(path('M4 9 L10 8 L12 13 L20 15 C23 16 22.5 19 21 19 L4 19 Z', '#d9534f'), line('M4 17 L21.5 17', '#f4f1e8', 1.8), line('M9 11 L12 10 M10.5 13 L13.5 12', INK, 1.1)),
  smoke: sticker(rect(8, 9, 9, 13, '#59606b', 2), rect(10, 6, 5, 3, '#c4cbd4'), path('M9 6 C3 6 3 1 8 2 C10 -1 16 0 15 4 C20 2 22 8 16 6 Z', '#e8e6e1'), line('M8 14 L17 14', '#f2d24b', 2)),
  binoculars: sticker(rect(2, 9, 8, 12, '#3a3f47', 3), rect(14, 9, 8, 12, '#3a3f47', 3), rect(9, 11, 6, 4, '#59606b'), rect(4, 4, 5, 5, '#59606b'), rect(15, 4, 5, 5, '#59606b'), circle(6, 18, 2, '#6fb3ff'), circle(18, 18, 2, '#6fb3ff')),
  bandage: sticker(path('M3 16 L16 3 C19 1 23 5 21 8 L8 21 C5 23 1 19 3 16 Z', '#f1c7a0'), path('M9 12 L12 9 L15 12 L12 15 Z', '#f4f1e8'), circle(17, 6.5, 0.7, INK, 'none'), circle(7, 17, 0.7, INK, 'none')),
  oil: sticker(path('M4 10 L16 10 L16 22 L4 22 Z', '#e0b32a'), path('M7 10 L7 6 L13 6 L13 10 Z', '#8792a3'), line('M10 6 L22 2', '#8792a3', 2), path('M21 6 C23 9 23 11 21 11 C19 11 19 9 21 6 Z', '#b06a30')),
  lockpick: sticker(circle(7, 17, 4.5, '#8a6d2f'), circle(7, 17, 1.6, '#f4f1e8'), line('M10 14 L20 4 L22 6', '#c4cbd4', 2.2), line('M16 8 L19 11 M13.5 10.5 L16 13', '#c4cbd4', 1.8)),
  spear: sticker(line('M3 21 L17 7', '#8a6a43', 2.6), path('M15 5 L22.5 1.5 L19 9 Z', '#dfe6ee'), line('M13.5 9 L15 10.5', '#c8382e', 1.8)),
  hammer: sticker(line('M4 21 L14 11', '#b06a30', 3), path('M10 5 L14.5 1.5 L22 9 L18.5 13 Z', '#8792a3')),
  flaregun: sticker(path('M3 8 L19 8 L21 6.5 L22.5 11 L19 13 L12 13 L10.5 21 L5.5 21 L7.5 13 L3 13 Z', '#e8662c'), line('M12 14 C14 17 11 18 10.5 16', INK, 1.1), circle(21, 4, 2, '#ffd23f')),
  vest: sticker(path('M5 3 L9 3 C10 6 14 6 15 3 L19 3 L20 9 L18 10 L18 22 L6 22 L6 10 L4 9 Z', '#4a6b52'), line('M12 7 L12 22 M8 14 L10 14 M14 14 L16 14', INK, 1.1)),
  syringe: sticker(path('M7 13 L15 5 L19 9 L11 17 Z', '#bfe6f2'), line('M9 15 L3 21', '#8792a3', 1.6), line('M15 2.5 L21.5 9 M18.5 5.5 L22 2', INK, 2)),
  whistle: sticker(path('M2 8 L14 8 C22 8 23 19 15 20 C10 20 8 17 8.5 13 L2 13 Z', '#e0b32a'), circle(15, 14, 2.4, '#8a6d2f'), line('M14 8 L14 4', INK, 1.4)),
  gael: person('#d9602f', path('M6 5 C7 1 17 1 18 5 L21 6 L6 6 Z', '#2f6fb0')),
  luna: person('#8a5ad9', path('M6 9 C5 1 19 1 18 9 C16 5 8 5 6 9 Z', '#5a3418'), circle(5.5, 9, 2, '#5a3418'), circle(18.5, 9, 2, '#5a3418')),
  katana: KATANA,
  sawedoff: SAWEDOFF, cannon: SAWEDOFF,
  luck: [rect(3, 3, 18, 18, '#f4f1e8', 4), ...[[8, 8], [16, 8], [12, 12], [8, 16], [16, 16]].map(([x, y]) => circle(x, y, 1.7, INK, 'none'))],
  ammo: [rect(3, 9, 18, 12, '#8a6d2f', 2), rect(6, 3, 3, 8, '#e0b84c', 1.5), rect(10.5, 3, 3, 8, '#e0b84c', 1.5), rect(15, 3, 3, 8, '#e0b84c', 1.5)],
  shells: [rect(3, 13, 18, 8, '#4d5a2f', 2), rect(5, 3, 4, 11, '#c8382e', 1.5), rect(10, 3, 4, 11, '#c8382e', 1.5), rect(15, 3, 4, 11, '#c8382e', 1.5)],
  objective: [rect(3, 3, 18, 18, '#b3261e', 3), line('M8 8 L16 16 M16 8 L8 16', '#fff4dc', 3.5)],
  sara: person('#2bb3ac', path('M7 6 C7 2 17 2 17 6 Z', '#ffffff'), line('M12 15 L12 21 M9 18 L15 18', '#ffffff', 1.8)),
  omar: person('#7a4a2b', line('M9 11 L15 11', '#3b2a1d', 2), path('M8 4 C10 1 14 1 16 4 Z', '#e0a070')),
  pilar: person('#8b7bb5', path('M6 9 C4 2 20 2 18 9 L16 5 L8 5 Z', '#e8e6e1'), line('M8 8 L16 8', INK, 1)),
  hugo: person('#e0b32a', path('M5 7 C6 0 18 0 19 7 Z', '#b9322a'), line('M5 18 L19 18', '#8a8f96', 2)),
  vera: person('#4f9dde', path('M6 7 C6 1 18 1 18 7 L20 7 L17 8 L7 7 Z', '#2b5f94'), rect(8, 17, 8, 5, '#f4f1e8'), line('M8 17 L12 20 L16 17', INK, 1)),
  bruno: person('#c98b4a', path('M6.5 6 C7 1 17 1 17.5 6 Z', '#f2c230'), path('M9 11 C10 14 14 14 15 11 Z', '#5a3b22'), line('M17 14 L21 22', '#9aa0a8', 2.4)),
  nadia: person('#b56fd6', path('M6 8 C5 1 19 1 18 8 L16 5 L8 5 Z', '#3b2447'), circle(19, 4, 2.6, '#3b2447'), line('M6 17 L2 13 M18 17 L22 13', SKIN, 2)),
  teo: person('#4fc08d', path('M6 6 C7 1 17 1 18 6 L22 7 L17 7 L6 6 Z', '#e8554d'), rect(1, 14, 6, 8, '#8a6a43')),
  lola: person('#e86a92', path('M8 5 C3 4 7 -1 10 1 C11 -1 14 -1 14 1 C18 -1 21 4 16 5 Z', '#ffffff'), rect(9, 16, 6, 7, '#ffffff')),
  iker: person('#d8c84a', path('M4 6 L8 5 C8 0 16 0 16 5 L20 6 Z', '#5b6b32'), line('M4 22 L21 12', '#6b4a2b', 2.6)),

  walker: [path('M6 23 L7 14 L17 14 L18 23 Z', '#6d6f5e'), line('M7 15 L1 13 M17 15 L23 16', DEAD, 2.4),
    circle(12, 8, 6, DEAD), ...eyes(7), line('M9 11.5 L11 10.5 L13 12 L15 11', INK, 1)],
  brute: [path('M2 23 L3 12 C6 9 18 9 21 12 L22 23 Z', '#7a4b3a'), circle(12, 8, 5, '#6f9a44'), ...eyes(7, 2),
    line('M9 11 L15 11', INK, 1.4), circle(4, 16, 2.6, '#6f9a44'), circle(20, 16, 2.6, '#6f9a44'), rect(9, 14, 6, 4, '#9aa0a8')],
  runner: [line('M11 15 L6 22 M13 15 L19 19 L21 23', '#4a5568', 3), path('M8 9 L16 8 L14 17 L9 16 Z', '#b9483f'),
    line('M9 11 L3 8 M15 11 L22 9', '#a8cc6a', 2.2), circle(14, 5.5, 4.2, '#a8cc6a'), circle(13, 5, 1, '#ff5a4d'), circle(16, 5, 1, '#ff5a4d')],
  colossus: [path('M1 23 L2 10 C6 5 18 5 22 10 L23 23 Z', '#8c1c1c'), path('M7 5 L5 0 L10 3 Z', '#e8e2c8'), path('M17 5 L19 0 L14 3 Z', '#e8e2c8'),
    circle(12, 8, 5.5, '#5d7f36'), circle(10, 7.5, 1.4, '#ff3b30'), circle(14, 7.5, 1.4, '#ff3b30'), line('M8.5 11.5 L10 10.5 L12 12 L14 10.5 L15.5 11.5', '#fff', 1.2)],

  bat: [path('M3 20 L5 22 L20 8 C23 5 19 1 16 4 Z', '#c99a5b'), circle(4, 21, 2, '#6b4a2b')],
  crowbar: [line('M5 21 L18 6 C20 3 23 6 20 9', '#d9534f', 3), line('M5 21 L3 20', '#d9534f', 3)],
  axe: [line('M5 22 L17 6', '#8a6a43', 3), path('M12 4 C16 0 22 4 22 10 L17 11 L13 8 Z', '#c4cbd4')],
  knives: [path('M4 17 L17 3 L19 5 L7 19 Z', '#d7dde5'), path('M20 17 L7 3 L5 5 L17 19 Z', '#d7dde5'), line('M3 21 L6 18 M21 21 L18 18', '#6b4a2b', 3)],
  pistol: [path('M3 7 L21 7 L21 11 L13 11 L11 19 L6 19 L8 11 L3 11 Z', '#9aa0a8'), line('M13 11 C14 14 11 15 10 14', INK, 1.2)],
  shotgun: [path('M2 16 L8 11 L11 13 L6 19 Z', '#8a6a43'), path('M8 9 L23 7 L23 10 L11 13 Z', '#6e7681'), rect(13, 12, 6, 3, '#8a6a43')],
  rifle: [path('M1 17 L7 12 L10 14 L4 20 Z', '#8a6a43'), line('M8 13 L23 7', '#6e7681', 2.6), rect(9, 6, 8, 3, '#3a3f47'), line('M13 13 L14 18', '#3a3f47', 2.4)],
  chainsaw: [rect(2, 9, 9, 9, '#f29a3f'), path('M11 11 L22 11 C24 13 24 15 22 16 L11 16 Z', '#c4cbd4'), line('M12 10 L13 9 M15 10 L16 9 M18 10 L19 9 M13 17 L14 18 M17 17 L18 18', INK, 1.2), line('M3 9 C3 3 10 3 10 9', INK, 2)],
  smg: [rect(3, 8, 15, 6, '#59606b'), line('M18 10 L23 10', '#9aa0a8', 2.4), rect(9, 14, 3, 8, '#3a3f47'), path('M4 14 L8 14 L6 20 L3 20 Z', '#3a3f47')],
  flashlight: [path('M2 16 L11 8 L15 12 L6 20 Z', '#4f9dde'), path('M11 8 L14 3 L21 10 L15 12 Z', '#c4cbd4'), line('M18 3 L20 1 M21 6 L23 5 M15 2 L15 0', '#f2d24b', 1.6)],
  molotov: [path('M7 12 C7 9 10 9 10 7 L14 7 C14 9 17 9 17 12 L17 22 L7 22 Z', '#4d9a6a'), rect(10, 5, 4, 2, '#e8e2c8'), path('M12 0 C16 2 15 5 12 5 C9 5 9 3 12 0 Z', '#f2793f')],
  food: [rect(5, 4, 14, 17, '#c4cbd4', 3), rect(5, 8, 14, 9, '#d9534f', 0), circle(12, 12.5, 2.6, '#f2d24b')],
  aaahh: [circle(12, 12, 10, DEAD), ...eyes(9, 3.5), path('M8 15 C9 12 15 12 16 15 C15 20 9 20 8 15 Z', '#3a0d0d')],

  generator: [rect(3, 8, 18, 13, '#f2c230', 2), rect(6, 5, 4, 3, '#59606b'), rect(14, 5, 4, 3, '#59606b'), path('M13 9 L8 15 L11.5 15 L10 20 L16 13 L12.5 13 Z', INK)],
  crate: [rect(3, 6, 18, 15, '#a9763f'), line('M3 6 L21 21 M21 6 L3 21', '#6b4a2b', 2), path('M12 0 L14 4 L18 4 L15 7 L16 10 L12 8 L8 10 L9 7 L6 4 L10 4 Z', '#f2d24b')],
  move: [circle(14, 4, 2.6, '#e8e6e1'), line('M13 8 L10 14 L14 17 L13 22 M10 14 L6 21 M13 9 L18 12 M12 9 L7 11', '#e8e6e1', 2.2)],
  door: [rect(5, 2, 14, 20, '#d9883a'), rect(8, 5, 8, 6, '#b56a22'), circle(15.5, 13, 1.4, '#f2d24b')],
  search: [circle(10, 10, 7, '#6fb3ff55', '#e8e6e1'), line('M15 15 L22 22', '#e8e6e1', 3)],
  noise: [path('M3 9 L7 9 L13 4 L13 20 L7 15 L3 15 Z', '#f2d24b'), line('M16 8 C18 10 18 14 16 16 M19 5 C23 9 23 15 19 19', '#f2d24b', 2)],
  pass: [circle(12, 12, 10, '#59606b'), line('M7 12 L11 16 L17 8', '#e8e6e1', 3)],
  shoot: [circle(12, 12, 8, 'none', '#f2554b'), circle(12, 12, 2, '#f2554b'), line('M12 1 L12 7 M12 17 L12 23 M1 12 L7 12 M17 12 L23 12', '#f2554b', 2)],
  hit: [path('M12 1 L15 8 L22 5 L18 12 L23 17 L15 16 L13 23 L10 16 L2 19 L7 12 L1 7 L9 8 Z', '#f29a3f')],
  take: [path('M5 14 L5 9 L8 9 L8 4 L11 4 L11 9 L14 3 L16 4 L14 10 L19 8 L20 11 L15 15 L14 22 L8 22 Z', SKIN)],
  spawn: [circle(12, 12, 10, '#3a1111'), circle(12, 10, 5, '#e8e2c8'), rect(9, 13, 6, 5, '#e8e2c8'), circle(10, 10, 1.4, INK), circle(14, 10, 1.4, INK)],
  exit: [rect(2, 4, 20, 16, '#2f9e52', 3), line('M7 12 L17 12 M13 7 L18 12 L13 17', '#fff', 2.6)],
  start: [line('M6 22 L6 2', '#e8e6e1', 2), path('M6 3 L20 7 L6 11 Z', '#6fb3ff')],
  heart: [path('M12 21 C-2 12 3 2 12 8 C21 2 26 12 12 21 Z', '#f2554b')],
};

const NS = 'http://www.w3.org/2000/svg';
// Retratos (generados con Gemini): [hoja, columna, fila, columnas, filas].
const s = (col, row) => ['supervivientes', col, row, 3, 2];
const z = (col, row) => ['zombis', col, row, 2, 2];
export const PHOTOS = {
  vera: s(0, 0), bruno: s(1, 0), nadia: s(2, 0), teo: s(0, 1), lola: s(1, 1), iker: s(2, 1),
  walker: z(0, 0), brute: z(1, 0), runner: z(0, 1), colossus: z(1, 1),
  mole: ['colosos', 0, 0, 2, 2], armored: ['colosos', 1, 0, 2, 2], howler: ['colosos', 0, 1, 2, 2], toxic: ['colosos', 1, 1, 2, 2],
  gael: ['ninos', 0, 0, 2, 1], luna: ['ninos', 1, 0, 2, 1],
  sara: ['nuevos', 0, 0, 2, 2], omar: ['nuevos', 1, 0, 2, 2], pilar: ['nuevos', 0, 1, 2, 2], hugo: ['nuevos', 1, 1, 2, 2],
};

// Suelos vistos desde arriba: celda [columna, fila] de img/suelos.jpg (3x2).
export const FLOOR_CELLS = { sofa: [0, 0], kitchen: [1, 0], bath: [2, 0], bed: [0, 1], boxes: [1, 1], street: [2, 1] };

// Recorta el borde de la casilla: las paredes las pinta el tablero.
export function floor(kind, size) {
  const [col, row] = FLOOR_CELLS[kind];
  return sheet('suelos.jpg', 300, 200, `${col * 100 + 2} ${row * 100 + 2} 96 96`, size);
}

// Muebles vistos desde arriba: celda [columna, fila] de img/muebles.png (4x2).
export const PIECE_CELLS = { sofa: [0, 0], table: [1, 0], bed: [2, 0], counter: [3, 0], bath: [0, 1], toilet: [1, 1], boxes: [2, 1], shelves: [3, 1] };
export function furniture(name, size) {
  const [col, row] = PIECE_CELLS[name];
  return sheet('muebles.png', 400, 200, `${col * 100} ${row * 100} 100 100`, size);
}

// Miniaturas cenitales: celda [columna, fila] de img/fichas.png (5x2).
export const SPRITE_CELLS = { police: [0, 0], muscle: [1, 0], walker: [2, 0], brute: [3, 0], runner: [4, 0],
  colossus: [0, 1], mole: [1, 1], armored: [2, 1], howler: [3, 1], toxic: [4, 1] };
export function sprite(name, x, y, size) {
  const [col, row] = SPRITE_CELLS[name];
  const svg = sheet('fichas.png', 500, 200, `${col * 100} ${row * 100} 100 100`, size);
  svg.setAttribute('x', x);
  svg.setAttribute('y', y);
  return svg;
}

function sheet(file, width, height, viewBox, size) {
  const svg = element('svg', { width: size, height: size, viewBox, preserveAspectRatio: 'none' });
  svg.appendChild(element('image', { href: `img/${file}`, width, height, preserveAspectRatio: 'none' }));
  return svg;
}

const element = (tag, attrs) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

// Iconos ilustrados: clave -> [hoja, columna, fila, columnas, filas].
const grid = (file, cols, rows, keys) => keys.map((k, i) => [k, [file, i % cols, Math.floor(i / cols), cols, rows]]);
export const ICON_CELLS = Object.fromEntries([
  ...grid('iconos', 6, 5, ['bat', 'crowbar', 'axe', 'knives', 'pistol', 'shotgun',
    'rifle', 'chainsaw', 'smg', 'flashlight', 'molotov', 'food',
    'aaahh', 'generator', 'crate', 'move', 'door', 'search',
    'noise', 'pass', 'shoot', 'hit', 'take', 'spawn',
    'exit', 'start', 'heart', 'board', 'unboard', 'trade']),
  ...grid('iconos2', 4, 3, ['machete', 'shovel', 'crossbow', 'revolver',
    'nailgun', 'medkit', 'firecracker', 'energy',
    'part', 'civilian', 'nest', 'kills']),
]);

// Las armas de caja usan el dibujo de su pariente.
const ALIAS = { tools: 'part', mazo: 'crowbar', cutter: 'chainsaw', golden: 'machete', militar: 'rifle', heavy: 'smg', twins: 'pistol', auto: 'shotgun', harpoon: 'rifle' };
for (const [key, like] of Object.entries(ALIAS)) ICON_CELLS[key] = ICON_CELLS[like];

export function drawing(key, attrs = {}) {
  if (ICON_CELLS[key]) {
    const [file, col, row, cols, rows] = ICON_CELLS[key];
    const svg = element('svg', { ...attrs, overflow: 'hidden', viewBox: `${col * 100 + 1} ${row * 100 + 1} 98 98` });
    svg.appendChild(element('image', { href: `img/${file}.png`, width: cols * 100, height: rows * 100 }));
    return svg;
  }
  if (PHOTOS[key]) {
    const [file, col, row, cols, rows] = PHOTOS[key];
    // El recorte entra un poco en la casilla para no coger la línea divisoria.
    const svg = element('svg', { ...attrs, overflow: 'hidden', viewBox: `${col * 24 + 0.4} ${row * 24 + 0.4} 23.2 23.2`,
      class: `${attrs.class || ''} photo` });
    svg.appendChild(element('image', { href: `img/${file}.jpg`, width: cols * 24, height: rows * 24 }));
    return svg;
  }
  const svg = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', ...attrs })) svg.setAttribute(k, v);
  for (const [tag, props] of ART[key]) {
    const el = svg.appendChild(document.createElementNS(NS, tag));
    for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
  }
  return svg;
}
export const icon = (key, size = 20) => drawing(key, { width: size, height: size, class: 'icon', 'aria-hidden': 'true' });
