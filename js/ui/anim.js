// Lo que se ve pasar sobre el mapa: disparos, golpes y zombis que caen.
const NS = 'http://www.w3.org/2000/svg';
const SIZE = 90;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const svgEl = (tag, attrs) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

// Las miniaturas que estaban y ya no están caen en su sitio antes de desaparecer.
export function fallen(map, before) {
  const svg = map.querySelector('svg');
  if (!svg || still()) return;
  const alive = new Set([...map.querySelectorAll('[data-id]')].map(e => e.dataset.id));
  for (const node of before) {
    if (!node.dataset.id.startsWith('z') || alive.has(node.dataset.id)) continue;
    const ghost = svg.appendChild(node.cloneNode(true));
    ghost.removeAttribute('data-id');
    ghost.setAttribute('class', 'caido');
    ghost.style.transformOrigin = `${node.dataset.x}px ${node.dataset.y}px`;
    setTimeout(() => ghost.remove(), 900);
  }
}

// El disparo va de la zona del tirador a la del blanco; el golpe cuerpo a cuerpo, sobre la propia zona.
export function strike(map, board, roll) {
  const svg = map.querySelector('svg');
  const from = board.zones[roll.from], to = board.zones[roll.to];
  if (!svg || !from || !to || still()) return;
  const centre = z => [z.x * SIZE + SIZE / 2, z.y * SIZE + SIZE / 2];
  const [ax, ay] = centre(from), [bx, by] = centre(to);
  const layer = svg.appendChild(svgEl('g', { 'pointer-events': 'none' }));
  setTimeout(() => layer.remove(), 900);
  // Atropello: un golpe en cada zona arrollada.
  if (roll.zones?.length) {
    for (const hit of roll.zones) {
      const [x, y] = centre(board.zones[hit.zone]);
      layer.appendChild(svgEl('g', { transform: `translate(${x} ${y})` }))
        .appendChild(svgEl('path', { class: hit.hits ? 'impacto' : 'impacto fallo', d: 'M-28 18 Q4 6 28-24 Q12 14 -22 26 Z' }));
    }
    return;
  }
  if (roll.ranged && roll.from !== roll.to) layer.appendChild(svgEl('line', { x1: ax, y1: ay, x2: bx, y2: by, class: 'disparo' }));
  const burst = layer.appendChild(svgEl('g', { transform: `translate(${bx} ${by})` }));
  burst.appendChild(svgEl('path', { class: roll.hits ? 'impacto' : 'impacto fallo',
    d: roll.ranged ? 'M0-24 L6-7 L23-8 L10 3 L17 21 L0 10 L-17 21 L-10 3 L-23-8 L-6-7 Z' : 'M-28 18 Q4 6 28-24 Q12 14 -22 26 Z' }));
}
