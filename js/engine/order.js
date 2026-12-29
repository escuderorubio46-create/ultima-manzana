// Orden de activación: un superviviente de cada jugador por turnos, empezando por quien abre la ronda.
export function turnOrder(state) {
  const n = state.players.length;
  const seats = Array.from({ length: n }, (_, i) => state.players[(state.first + i) % n])
    .map(p => state.survivors.filter(s => s.ownerId === p.id)).filter(list => list.length);
  const longest = Math.max(0, ...seats.map(list => list.length));
  return Array.from({ length: longest }, (_, i) => seats.flatMap(list => list[i] || [])).flat();
}

export const nextUp = state => (state.activeSurvivor ? state.survivors.find(s => s.id === state.activeSurvivor) : turnOrder(state).find(s => !s.done));

// En solitario no hay a quién esperar: se elige el orden.
export const freeOrder = state => new Set(state.survivors.map(s => s.ownerId)).size < 2;
