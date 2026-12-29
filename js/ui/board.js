import { SURVIVORS, ZOMBIES, zombieName } from '../engine/content.js';
import { label } from '../engine/survivor.js';
import { lastMoveText } from './recap.js';
import { drawing, floor, furniture, sprite } from './art.js';
import { decorate, crossings, DECOR, spots } from './scenery.js';

// Fondo de cada mueble respecto al lado de su celda, para arrimarlo a la pared.
const DEPTH = { sofa: 0.4, bed: 0.68, counter: 0.32, bath: 0.31, toilet: 0.42, shelves: 0.4, boxes: 0.52 };
const SIZE = 90;
const COLORS = { vera: '#4f9dde', bruno: '#c98b4a', nadia: '#b56fd6', teo: '#4fc08d', lola: '#e86a92', iker: '#d8c84a', sara: '#2bb3ac', omar: '#d9783a', pilar: '#9d8ac9', hugo: '#e0b32a', gael: '#f07b4a', luna: '#8a7bf0' };

const ZOMBIE_ORDER = Object.keys(ZOMBIES);

const svgEl = (tag, attrs = {}, text) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== undefined) el.textContent = text;
  return el;
};

export { COLORS };

export function renderBoard(container, state, legal, onPick, { intent = null, marks = [], onMark } = {}) {
  const { board } = state;
  const svg = svgEl('svg', { viewBox: `-4 -4 ${board.cols * SIZE + 8} ${board.rows * SIZE + 8}` });
  const add = (tag, attrs, text) => svg.appendChild(svgEl(tag, attrs, text));
  const deco = decorate(board);
  const tokens = svgEl('g');
  for (const z of Object.values(board.zones)) {
    const x = z.x * SIZE, y = z.y * SIZE;
    const rect = add('rect', { x: x + 1, y: y + 1, width: SIZE - 2, height: SIZE - 2,
      fill: z.kind === 'street' ? '#6c7077' : '#6b5a45', class: legal.has(z.id) ? 'zone legal' : 'zone' });
    if (legal.has(z.id)) rect.addEventListener('click', () => onPick(z.id));
    rect.addEventListener('contextmenu', e => { e.preventDefault(); onMark?.(z.id); });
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
      const turn = ((z.x * 7 + z.y * 13) % 4) * 90;
      scene.appendChild(svgEl('g', { transform: `rotate(${turn} ${SIZE / 2} ${SIZE / 2})` })).appendChild(floor('street', SIZE));
      // Aceras en los lados sin calle.
      for (const [dx, dy, ax, ay, w, h] of [[-1, 0, 0, 0, 11, 90], [1, 0, 79, 0, 11, 90], [0, -1, 0, 0, 90, 11], [0, 1, 0, 79, 90, 11]])
        if (!open(dx, dy)) shape('rect', { x: ax, y: ay, width: w, height: h, fill: '#696e76' });
      const across = open(-1, 0) || open(1, 0), up = open(0, -1) || open(0, 1);
      if (across !== up) shape('line', { x1: up ? SIZE / 2 : 0, y1: up ? 0 : SIZE / 2, x2: up ? SIZE / 2 : SIZE, y2: up ? SIZE : SIZE / 2,
        stroke: '#d8c25a', 'stroke-width': 2, 'stroke-dasharray': '12 9' });
    } else {
      const { kind, piece, wall } = deco.get(z.id);
      const room = scene.appendChild(svgEl('g', { class: 'floor-room' }));
      room.appendChild(floor(kind, SIZE));
      if (piece) {
        // El dibujo mira hacia abajo: se arrima arriba y se gira hasta su pared.
        const turn = wall ? { '0,-1': 0, '1,0': 90, '0,1': 180, '-1,0': 270 }[wall] : 0;
        const top = wall ? 4 + (DEPTH[piece] * 82) / 2 - 41 : SIZE / 2 - 41;
        room.appendChild(svgEl('g', { transform: `rotate(${turn} ${SIZE / 2} ${SIZE / 2}) translate(4 ${top})` })).appendChild(furniture(piece, 82));
      }
    }
    const { key, vertical } = deco.get(z.id);
    // En las salas los muebles ya van en la textura.
    if (key && z.kind === 'street') {
      const item = scene.appendChild(svgEl('g', vertical ? { transform: `rotate(90 ${SIZE / 2} ${SIZE / 2})` } : {}));
      for (const [tag, attrs] of DECOR[key]) item.appendChild(svgEl(tag, attrs));
    }
    if (z.dark) {
      shape('rect', { x: 0, y: 0, width: SIZE, height: SIZE, fill: '#050b18', opacity: 0.45 });
      for (const ex of [SIZE - 19, SIZE - 9]) shape('circle', { cx: ex, cy: 12, r: 2.6, fill: '#ff4a38', class: 'eyes' });
    }
    text(14, 11, label(z.id), 8, '#ffffff66');
    shape('rect', { x: 0.5, y: 0.5, width: SIZE - 1, height: SIZE - 1, fill: 'none', stroke: '#ffffff1f', 'stroke-width': 1 });
    const HUE = { blue: '#4f9dff', green: '#5fdc6a' };
    if (z.spawn) {
      // Marca discreta en la boca de la calle: una flecha pequeña hacia dentro con su número.
      const idle = z.color && !state.activeColors.includes(z.color);
      const street = (dx, dy) => board.zones[`${z.x + dx},${z.y + dy}`]?.kind === 'street';
      const turn = z.y === 0 && street(0, 1) ? 0 : z.x === board.cols - 1 && street(-1, 0) ? 90 : z.y === board.rows - 1 && street(0, -1) ? 180 : 270;
      const mark = add('g', { transform: `translate(${x + SIZE / 2} ${y + SIZE / 2}) rotate(${turn})`, opacity: idle ? 0.5 : 0.85 });
      mark.appendChild(svgEl('path', { d: `M-16 ${-SIZE / 2 + 1} H16 L0 ${-SIZE / 2 + 15} Z`, fill: z.color ? HUE[z.color] : '#8f1d18', stroke: '#120f0d', 'stroke-width': 1 }))
        .appendChild(svgEl('title', {}, idle ? 'Entrada de zombis dormida: despierta con su hallazgo' : 'Por aquí entran zombis al final de cada ronda'));
      const spot = { 0: [SIZE / 2, 9], 90: [SIZE - 6, SIZE / 2 + 3], 180: [SIZE / 2, SIZE - 3], 270: [6, SIZE / 2 + 3] }[turn];
      add('text', { x: x + spot[0], y: y + spot[1], 'font-size': 8, 'font-weight': 700, 'text-anchor': 'middle', fill: z.color ? '#08121c' : '#fff', 'pointer-events': 'none', opacity: idle ? 0.7 : 1 }, z.spawn);
    }
    if (z.objective && z.color) add('circle', { cx: x + SIZE / 2, cy: y + SIZE - 16, r: 17, fill: 'none', stroke: HUE[z.color], 'stroke-width': 4, 'pointer-events': 'none' });
    if (z.target || z.alarm) {
      const hue = z.alarm ? '#ff4a38' : '#f2d24b';
      add('rect', { x: x + 8, y: y + 8, width: SIZE - 16, height: SIZE - 16, rx: 6, fill: 'none', stroke: hue, 'stroke-width': 4, 'stroke-dasharray': '10 6', 'pointer-events': 'none' });
      add('text', { x: x + SIZE / 2, y: y + 22, 'font-size': 12, 'font-weight': 700, 'text-anchor': 'middle', fill: hue, 'pointer-events': 'none' }, z.alarm ? 'ALARMA' : 'APARCAR');
    }
    if (z.start) art('start', SIZE - 20, SIZE - 22, 18, 'Inicio');
    if (z.exit) art('exit', SIZE / 2 - 22, SIZE - 46, 44, 'Salida');
    if (z.objective) art(z.objective, SIZE / 2 - 13, SIZE - 29, 26, { objective: 'Caja objetivo', food: 'Raciones', generator: 'Generador', crate: 'Caja con arma especial', tools: 'Herramientas', part: 'Pieza de antena', civilian: 'Vecino atrapado', nest: 'Nido' }[z.objective]);
    if (state.noise[z.id]) { art('noise', 3, SIZE - 19, 16, 'Ruido'); text(24, SIZE - 11, state.noise[z.id], 12, '#f2d24b'); }
    // Una miniatura por zombi. Con supervivientes en la zona se quedan en la franja de arriba.
    const horde = state.zombies.filter(q => q.zone === z.id).sort((p, q) => ZOMBIE_ORDER.indexOf(q.type) - ZOMBIE_ORDER.indexOf(p.type));
    const shared = state.survivors.some(q => q.zone === z.id && !q.escaped);
    spots(horde.length, 86, shared ? 34 : 66).forEach((spot, i) => {
      const zombie = horde[i], big = zombie.type === 'colossus' ? 1.45 : zombie.type === 'brute' ? 1.3 : 1.15;
      const size = spot.size * big, cx = x + 2 + spot.x + spot.size / 2, cy = y + (shared ? 3 : 14) + spot.y + spot.size / 2;
      const base = add('ellipse', { cx, cy: cy + spot.size * 0.12, rx: spot.size * 0.46, ry: spot.size * 0.38, fill: '#3a0b0b', opacity: 0.75, stroke: '#e5342b', 'stroke-width': 1.2, 'pointer-events': 'none' });
      const figure = sprite(zombie.variant || zombie.type, cx - size / 2, cy - size / 2, size);
      figure.prepend(svgEl('title', {}, zombieName(zombie)));
      if (legal.has(z.id)) figure.setAttribute('pointer-events', 'none');
      const mover = tokens.appendChild(svgEl('g', { 'data-id': zombie.id, 'data-x': cx, 'data-y': cy }));
      mover.append(base, figure);
    });
    // Con muchos zombis, el total a la vista: salir de ahí cuesta una acción por cada uno.
    if (horde.length > 4) {
      tokens.appendChild(svgEl('rect', { x: x + SIZE - 30, y: y + SIZE - 17, width: 28, height: 15, rx: 3, fill: '#a8201a', stroke: '#120f0d', 'pointer-events': 'none' }));
      tokens.appendChild(svgEl('text', { x: x + SIZE - 16, y: y + SIZE - 6, 'font-size': 11, 'font-weight': 700, 'text-anchor': 'middle', fill: '#fff', 'pointer-events': 'none' }, `×${horde.length}`));
    }
    // Fichas separadas: cada retrato recortado en círculo, con su anillo y su sombra.
    state.survivors.filter(s => s.zone === z.id && !s.escaped).forEach((s, i) => {
      const cx = x + 17 + (i % 3) * 28, cy = y + 52 + Math.floor(i / 3) * 26, on = state.activeSurvivor === s.id;
      const mover = tokens.appendChild(svgEl('g', { 'data-id': s.id, 'data-x': cx, 'data-y': cy }));
      mover.appendChild(svgEl('circle', { cx, cy: cy + 2, r: 13, fill: '#000', opacity: 0.55, 'pointer-events': 'none' }));
      add('clipPath', { id: `token-${s.id}` }).appendChild(svgEl('circle', { cx, cy, r: 12 }));
      const token = mover.appendChild(svgEl('g', { 'clip-path': `url(#token-${s.id})` }));
      const face = drawing(s.id, { x: cx - 12, y: cy - 12, width: 24, height: 24 });
      face.prepend(svgEl('title', {}, SURVIVORS.find(d => d.id === s.id).name));
      if (legal.has(z.id)) face.setAttribute('pointer-events', 'none');
      token.appendChild(face);
      if (!on && !s.done && s.ownerId === state.players[state.turn]?.id && !state.result)
        mover.appendChild(svgEl('circle', { cx, cy, r: 16, class: 'turno', 'pointer-events': 'none' }));
      mover.appendChild(svgEl('circle', { cx, cy, r: 12.5, class: on ? 'ring on' : 'ring', fill: 'none', stroke: on ? '#fff' : COLORS[s.id], 'stroke-width': on ? 3.5 : 2, 'pointer-events': 'none' }));
      // El acompañante, más pequeño, pegado a su líder.
      (state.companions || []).filter(c => c.leader === s.id).forEach((c, k) => {
        const px = cx + 9 - k * 18, py = cy + 10;
        add('clipPath', { id: `token-c-${c.id}` }).appendChild(svgEl('circle', { cx: px, cy: py, r: 8 }));
        const face = drawing(c.id, { x: px - 8, y: py - 8, width: 16, height: 16 });
        face.prepend(svgEl('title', {}, `${SURVIVORS.find(d => d.id === c.id).name}, acompañante`));
        mover.appendChild(svgEl('g', { 'clip-path': `url(#token-c-${c.id})`, 'pointer-events': 'none' })).appendChild(face);
        mover.appendChild(svgEl('circle', { cx: px, cy: py, r: 8.5, fill: 'none', stroke: '#f2d24b', 'stroke-width': 1.5, 'pointer-events': 'none' }));
      });
    });
  }
  // Pasos de cebra sobre el límite entre zonas.
  for (const c of crossings(board)) {
    for (let k = 0; k < 6; k++) {
      const along = 15 + k * 11;
      add('rect', { x: c.vertical ? c.x * SIZE + along : (c.x + 1) * SIZE - 9, y: c.vertical ? (c.y + 1) * SIZE - 9 : c.y * SIZE + along,
        width: c.vertical ? 6 : 18, height: c.vertical ? 18 : 6, fill: '#e8e6e1', opacity: 0.45, 'pointer-events': 'none' });
    }
  }
  // Coches: fuera de las zonas para poder deslizarse; si coinciden dos, se apartan un poco.
  const cars = svg.appendChild(svgEl('g', { 'pointer-events': 'none' }));
  for (const car of state.cars) {
    const z = board.zones[car.zone];
    const street = (dx, dy) => board.zones[`${z.x + dx},${z.y + dy}`]?.kind === 'street';
    const vertical = (street(0, -1) || street(0, 1)) && !(street(-1, 0) || street(1, 0));
    const shared = state.cars.filter(q => q.zone === car.zone);
    const shift = shared.length > 1 ? shared.indexOf(car) * 34 - 17 : 0;
    const x = z.x * SIZE + (vertical ? shift : 0), y = z.y * SIZE + (vertical ? 0 : shift);
    const mover = cars.appendChild(svgEl('g', { 'data-id': car.id, 'data-x': x, 'data-y': y }));
    const place = mover.appendChild(svgEl('g', { transform: `translate(${x} ${y})` }));
    place.appendChild(svgEl('g', vertical ? { transform: `rotate(90 ${SIZE / 2} ${SIZE / 2})` } : {})).appendChild(sprite(car.type, 7, 7, 76));
    if (car.crate) place.appendChild(drawing('crate', { x: SIZE - 30, y: 6, width: 24, height: 24, overflow: 'visible' }))
      .prepend(svgEl('title', {}, 'Caja de armas en el maletero'));
    place.appendChild(svgEl('rect', { x: 12, y: SIZE - 21, width: SIZE - 24, height: 14, rx: 7, fill: '#0b0d10cc' }));
    place.appendChild(svgEl('text', { x: SIZE / 2, y: SIZE - 11, 'font-size': 9, fill: '#fff', 'text-anchor': 'middle' },
      `${car.type === 'police' ? 'Policía' : 'Deportivo'} ${car.riders.length}/4`));
  }
  // Fichas y avisos, siempre por encima de los coches.
  svg.appendChild(tokens);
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
      const wall = (a, b) => { line(a, b, '#15171b', 9); line(a, b, '#a2978a', 3); };
      if (e?.opening) { wall(0, SIZE * 0.2); wall(SIZE * 0.8, SIZE); continue; }
      if (!e) { wall(0, SIZE); continue; }
      wall(0, SIZE * 0.28);
      wall(SIZE * 0.72, SIZE);
      if (e.broken && e.open) {
        // Puerta rota del refugio: astillas en rojo y amarillo, para saber qué hay que tapiar.
        for (let k = 0; k < 6; k++) line(SIZE * (0.29 + k * 0.07), SIZE * (0.34 + k * 0.07), k % 2 ? '#ff4a38' : '#f2d24b', 11);
        continue;
      }
      if (e.open) { line(SIZE * 0.28, SIZE * 0.34, '#e8e6e1', 9); line(SIZE * 0.66, SIZE * 0.72, '#e8e6e1', 9); continue; }
      if (e.barred) {
        // Puerta tapiada: tablones.
        line(SIZE * 0.29, SIZE * 0.71, '#15171b', 13); line(SIZE * 0.31, SIZE * 0.69, '#8a6a42', 9); line(SIZE * 0.36, SIZE * 0.64, '#15171b', 3);
        continue;
      }
      const locked = e.lock && !state.activeColors.includes(e.lock);
      line(SIZE * 0.29, SIZE * 0.71, '#15171b', 13);
      line(SIZE * 0.31, SIZE * 0.69, locked ? '#35c24a' : '#d9883a', 9);
    }
  }
  // Contorno de los edificios que tocan el borde del tablero.
  for (const z of Object.values(board.zones).filter(q => q.kind === 'building')) {
    const x = z.x * SIZE, y = z.y * SIZE;
    for (const [on, x1, y1, x2, y2] of [[z.x === 0, x, y, x, y + SIZE], [z.y === 0, x, y, x + SIZE, y],
      [z.x === board.cols - 1, x + SIZE, y, x + SIZE, y + SIZE], [z.y === board.rows - 1, x, y + SIZE, x + SIZE, y + SIZE]])
      if (on) add('line', { x1, y1, x2, y2, stroke: '#15171b', 'stroke-width': 9, 'stroke-linecap': 'square', 'pointer-events': 'none' });
  }
  // Las jugadas posibles van por encima de todo; no capturan el clic.
  for (const id of legal) {
    const z = board.zones[id];
    add('rect', { x: z.x * SIZE + 5, y: z.y * SIZE + 5, width: SIZE - 10, height: SIZE - 10, rx: 6, class: 'target', 'pointer-events': 'none' });
  }
  // Flechas de intención de los zombis y marcas de los jugadores, por encima de todo.
  const centre = id => ({ x: board.zones[id].x * SIZE + SIZE / 2, y: board.zones[id].y * SIZE + SIZE / 2 });
  for (const group of intent || []) {
    const from = centre(group.from);
    if (group.attack) add('circle', { cx: from.x, cy: from.y, r: 40, class: 'intent-attack', 'pointer-events': 'none' });
    for (const id of group.to) {
      const to = centre(id), dx = (to.x - from.x) / SIZE, dy = (to.y - from.y) / SIZE;
      const tip = { x: from.x + dx * 58, y: from.y + dy * 58 };
      add('line', { x1: from.x + dx * 18, y1: from.y + dy * 18, x2: tip.x, y2: tip.y, class: 'intent', 'pointer-events': 'none' });
      add('path', { d: `M${tip.x + dx * 12} ${tip.y + dy * 12} L${tip.x - dy * 8} ${tip.y + dx * 8} L${tip.x + dy * 8} ${tip.y - dx * 8} Z`, class: 'intent-tip', 'pointer-events': 'none' });
    }
  }
  const act = state.lastAct;
  if (act && board.zones[act.zone] && !state.result) {
    const { x, y } = centre(act.zone);
    add('rect', { x: x - SIZE / 2 + 3, y: y - SIZE / 2 + 3, width: SIZE - 6, height: SIZE - 6, rx: 8, class: 'hecho-ahora', stroke: COLORS[act.who], 'pointer-events': 'none' });
    add('text', { x, y: y - SIZE / 2 + 17, class: 'mark-name', 'text-anchor': 'middle', 'pointer-events': 'none' }, lastMoveText(act));
  }
  for (const m of marks) {
    if (!board.zones[m.zone]) continue;
    const { x, y } = centre(m.zone);
    add('circle', { cx: x, cy: y, r: 34, class: 'mark', 'pointer-events': 'none' });
    add('text', { x, y: y - 36, class: 'mark-name', 'text-anchor': 'middle', 'pointer-events': 'none' }, m.name);
  }
  container.replaceChildren(svg);
}
