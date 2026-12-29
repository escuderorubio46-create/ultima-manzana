import { applyAction } from '../engine/game.js';
import { createRng } from '../engine/rng.js';
import { neighbors } from '../engine/map.js';

// Zonas donde la acción sería aceptada: se prueba sobre una copia del estado.
export function legalTargets(state, playerId, survivorId, type, extra = {}) {
  const survivor = state.survivors.find(s => s.id === survivorId);
  const accepts = args => applyAction(structuredClone({ ...state, log: [] }), playerId,
    { type, survivorId, ...args, ...extra }, createRng({ seed: 1 })).ok;
  if (type !== 'move' && type !== 'drive') return { zones: Object.keys(state.board.zones).filter(zone => accepts({ zone })), paths: {} };
  const paths = {};
  let frontier = [[]];
  for (let step = 0; step < (type === 'drive' ? 2 : 3); step++) {
    const next = [];
    for (const path of frontier) {
      for (const n of neighbors(state.board, path.at(-1) || survivor.zone)) {
        if (n.id === survivor.zone || (n.edge.door && !n.edge.open)) continue;
        // Se sigue buscando aunque el paso intermedio no valga por sí solo (Carga sin acciones).
        const route = [...path, n.id];
        next.push(route);
        if (!paths[n.id] && accepts({ path: route })) paths[n.id] = route;
      }
    }
    frontier = next;
  }
  return { zones: Object.keys(paths), paths };
}
