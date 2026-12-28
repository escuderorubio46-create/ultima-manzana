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

export const ART = {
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
export function drawing(key, attrs = {}) {
  const svg = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', ...attrs })) svg.setAttribute(k, v);
  for (const [tag, props] of ART[key]) {
    const el = svg.appendChild(document.createElementNS(NS, tag));
    for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
  }
  return svg;
}
export const icon = (key, size = 20) => drawing(key, { width: size, height: size, class: 'icon', 'aria-hidden': 'true' });
