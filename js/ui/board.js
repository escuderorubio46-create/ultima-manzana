import { SURVIVORS, ZOMBIES } from '../engine/content.js';
import { label } from '../engine/survivor.js';
import { drawing } from './art.js';
import { decorate, crossings, DECOR } from './scenery.js';

const SIZE = 90;
const COLORS = { vera: '#4f9dde', bruno: '#c98b4a', nadia: '#b56fd6', teo: '#4fc08d', lola: '#e86a92', iker: '#d8c84a' };

const svgEl = (tag, attrs = {}, text) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== undefined) el.textContent = text;
  return el;
};

export function renderBoard(container, state, legal, onPick) {
  const { board } = state;
  const svg = svgEl('svg', { viewBox: `-4 -4 ${board.cols * SIZE + 8} ${board.rows * SIZE + 8}` });
  const add = (tag, attrs, text) => svg.appendChild(svgEl(tag, attrs, text));
  const deco = decorate(board);
  for (const z of Object.values(board.zones)) {
    const x = z.x * SIZE, y = z.y * SIZE;
    const rect = add('rect', { x: x + 1, y: y + 1, width: SIZE - 2, height: SIZE - 2,
      fill: z.kind === 'street' ? '#6c7077' : '#6b5a45', class: legal.has(z.id) ? 'zone legal' : 'zone' });
    if (legal.has(z.id)) rect.addEventListener('click', () => onPick(z.id));
    const text = (tx, ty, value, size = 11, fill = '#cfd3d8') => add('text', { x: x + tx, y: y + ty, 'font-size': size, fill }, value);
    const art = (key, ax, ay, size, tip) => {
      const g = drawing(key, { x: x + ax, y: y + ay, width: size, height: size, overflow: 'visible' });
      if (tip) g.prepend(svgEl('title', {}, tip));
      if (legal.has(z.id)) g.setAttribute('pointer-events', 'none');
      svg.appendChild(g);
    };
    // Suelo y decorado. No capturan clics.
    const scene = svg.appendChild(svgEl('g', { transform: `translate(${x} ${y})`, 'pointer-events': 'none' }));
    const shape = (tag, attrs) => scene.appendChild(svgEl(tag, attrs));
    const open = (dx, dy) => board.zones[`${z.x + dx},${z.y + dy}`]?.kind === 'street';
    if (z.kind === 'street') {
      for (let k = 0; k < 14; k++) shape('circle', { cx: (k * 37 + z.x * 11) % 86 + 2, cy: (k * 53 + z.y * 17) % 86 + 2, r: 1, fill: '#8a8e95' });
      // Aceras en los lados sin calle.
      for (const [dx, dy, ax, ay, w, h] of [[-1, 0, 0, 0, 11, 90], [1, 0, 79, 0, 11, 90], [0, -1, 0, 0, 90, 11], [0, 1, 0, 79, 90, 11]])
        if (!open(dx, dy)) shape('rect', { x: ax, y: ay, width: w, height: h, fill: '#a7a9ac' });
      const across = open(-1, 0) || open(1, 0), up = open(0, -1) || open(0, 1);
      if (across !== up) shape('line', { x1: up ? SIZE / 2 : 0, y1: up ? 0 : SIZE / 2, x2: up ? SIZE / 2 : SIZE, y2: up ? SIZE : SIZE / 2,
        stroke: '#d8c25a', 'stroke-width': 2, 'stroke-dasharray': '12 9' });
    } else {
      shape('rect', { x: 0, y: 0, width: SIZE, height: SIZE, fill: deco.get(z.id).floor });
      for (let k = 1; k < 5; k++) {
        shape('line', { x1: 0, y1: k * 18, x2: SIZE, y2: k * 18, stroke: '#00000030', 'stroke-width': 1 });
        shape('line', { x1: k * 18, y1: 0, x2: k * 18, y2: SIZE, stroke: '#00000018', 'stroke-width': 1 });
      }
    }
    const { key, vertical } = deco.get(z.id);
    if (key) {
      const item = scene.appendChild(svgEl('g', vertical ? { transform: `rotate(90 ${SIZE / 2} ${SIZE / 2})` } : {}));
      for (const [tag, attrs] of DECOR[key]) item.appendChild(svgEl(tag, attrs));
    }
    if (z.dark) {
      shape('rect', { x: 0, y: 0, width: SIZE, height: SIZE, fill: '#0d2748', opacity: 0.72 });
      shape('rect', { x: SIZE - 26, y: 4, width: 22, height: 16, rx: 3, fill: '#5a1414', stroke: '#e8554d' });
      for (const ex of [SIZE - 19, SIZE - 11]) shape('circle', { cx: ex, cy: 12, r: 2.4, fill: '#ff6a55' });
    }
    if (legal.has(z.id)) shape('rect', { x: 3, y: 3, width: SIZE - 6, height: SIZE - 6, fill: '#e0a33a', opacity: 0.18 });
    text(14, 10, label(z.id), 9, '#b9bec6');
    const HUE = { blue: '#4f9dff', green: '#5fdc6a' };
    const car = state.cars.find(q => q.zone === z.id);
    if (car) {
      const body = scene.appendChild(svgEl('g', deco.get(z.id)?.vertical ? { transform: `rotate(90 ${SIZE / 2} ${SIZE / 2})` } : {}));
      for (const [tag, attrs] of DECOR[car.type === 'police' ? 'policeCar' : 'redCar']) body.appendChild(svgEl(tag, attrs));
      text(SIZE / 2, SIZE - 8, `${car.type === 'police' ? 'Policía' : 'Deportivo'} ${car.riders.length}/4${car.crate ? ' ★' : ''}`, 9, '#fff');
    }
    if (z.spawn) {
      const idle = z.color && !state.activeColors.includes(z.color);
      if (z.color) add('circle', { cx: x + SIZE - 14, cy: y + 13, r: 13, fill: HUE[z.color], opacity: idle ? 0.55 : 1, 'pointer-events': 'none' });
      art('spawn', SIZE - 24, 3, 20, idle ? 'Aparición dormida: se activa con su objetivo' : 'Aquí salen zombis');
      text(SIZE - 29, 12, z.spawn, 11, '#ff8a80');
    }
    if (z.objective && z.color) add('circle', { cx: x + SIZE / 2, cy: y + SIZE - 16, r: 17, fill: 'none', stroke: HUE[z.color], 'stroke-width': 4, 'pointer-events': 'none' });
    if (z.start) art('start', SIZE - 20, SIZE - 22, 18, 'Inicio');
    if (z.exit) art('exit', SIZE / 2 - 14, SIZE - 29, 28, 'Salida');
    if (z.objective) art(z.objective, SIZE / 2 - 13, SIZE - 29, 26, { food: 'Raciones', generator: 'Generador', crate: 'Caja con arma especial' }[z.objective]);
    if (state.noise[z.id]) { art('noise', 3, SIZE - 19, 16, 'Ruido'); text(24, SIZE - 11, state.noise[z.id], 12, '#f2d24b'); }
    Object.keys(ZOMBIES).filter(t => state.zombies.some(q => q.zone === z.id && q.type === t)).forEach((type, i) => {
      const count = state.zombies.filter(q => q.zone === z.id && q.type === type).length;
      art(type, 3 + i * 21, 16, type === 'colossus' ? 27 : 24, count + ' ' + ZOMBIES[type].name);
      add('circle', { cx: x + 23 + i * 21, cy: y + 37, r: 7, fill: '#8c1c1c', 'pointer-events': 'none' });
      text(23 + i * 21, 37, count, 10, '#fff');
    });
    state.survivors.filter(s => s.zone === z.id).forEach((s, i) => {
      const ax = 4 + (i % 3) * 28, ay = 42 + Math.floor(i / 3) * 23, on = state.activeSurvivor === s.id;
      add('circle', { cx: x + ax + 12, cy: y + ay + 12, r: 13, fill: COLORS[s.id], 'fill-opacity': 0.45,
        stroke: on ? '#fff' : COLORS[s.id], 'stroke-width': on ? 3 : 1.5, 'pointer-events': 'none' });
      art(s.id, ax, ay, 24, SURVIVORS.find(d => d.id === s.id).name);
    });
  }
  // Pasos de cebra sobre el límite entre zonas.
  for (const c of crossings(board)) {
    for (let k = 0; k < 6; k++) {
      const along = 15 + k * 11;
      add('rect', { x: c.vertical ? c.x * SIZE + along : (c.x + 1) * SIZE - 9, y: c.vertical ? (c.y + 1) * SIZE - 9 : c.y * SIZE + along,
        width: c.vertical ? 6 : 18, height: c.vertical ? 18 : 6, fill: '#e8e6e1', opacity: 0.75, 'pointer-events': 'none' });
    }
  }
  // Paredes entre zonas sin paso y puertas.
  const edges = new Map(board.edges.map(e => [[e.a, e.b].sort().join('|'), e]));
  for (const z of Object.values(board.zones)) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const n = board.zones[`${z.x + dx},${z.y + dy}`];
      if (!n) continue;
      const e = edges.get([z.id, n.id].sort().join('|'));
      if (e && !e.door && !e.opening) continue;
      const x = (z.x + dx) * SIZE, y = (z.y + dy) * SIZE;
      const line = (a, b, color, width) => add('line', {
        x1: dx ? x : x + a, y1: dx ? y + a : y, x2: dx ? x : x + b, y2: dx ? y + b : y, stroke: color, 'stroke-width': width, 'pointer-events': 'none' });
      if (e?.opening) { line(0, SIZE * 0.22, '#111', 5); line(SIZE * 0.78, SIZE, '#111', 5); continue; }
      line(0, SIZE, '#111', 5);
      if (e) line(SIZE * 0.3, SIZE * 0.7, e.open ? '#e8e6e1' : e.lock && !state.activeColors.includes(e.lock) ? '#35c24a' : '#d9883a', 7);
    }
  }
  container.replaceChildren(svg);
}
