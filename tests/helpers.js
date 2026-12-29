import { createState } from '../js/engine/state.js';

// Mapa a partir de texto: '.' calle, letra minúscula = sala, mayúscula = sala con zona oscura.
// Misma sala = paso libre; calle-calle = paso libre; calle-sala = puerta cerrada; salas distintas = pared.
export function boardFrom(ascii) {
  const rows = ascii.trim().split('\n').map(r => r.trim());
  const zones = {}, edges = [];
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    const street = c === '.';
    zones[`${x},${y}`] = { id: `${x},${y}`, x, y, kind: street ? 'street' : 'building',
      room: street ? null : c.toLowerCase(), dark: !street && c !== c.toLowerCase(),
      objective: null, spawn: null, start: false, exit: false };
  }));
  for (const z of Object.values(zones)) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const n = zones[`${z.x + dx},${z.y + dy}`];
      if (!n) continue;
      if (z.room === n.room) edges.push({ a: z.id, b: n.id, door: false, open: true });
      else if (!z.room || !n.room) edges.push({ a: z.id, b: n.id, door: true, open: false });
    }
  }
  return { cols: rows[0].length, rows: rows.length, zones, edges };
}

export const players = n => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `J${i + 1}`, connected: true }));

export function stateWith({ map = '....\n....', nPlayers = 6, mission = 'salida', difficulty = 'easy' } = {}) {
  const board = boardFrom(map);
  board.zones['0,0'].start = true;
  // Las pruebas empiezan siempre por el primer jugador.
  return Object.assign(createState({ difficulty, mission, players: players(nPlayers), seed: 1, board }), { first: 0, turn: 0 });
}

// Dados fijos; baraja sin mezclar.
export function fixedRng(dice = []) {
  const q = [...dice];
  return { d6: () => { if (!q.length) throw new Error('sin dados'); return q.shift(); }, next: () => 0, shuffle: a => a };
}

export const card = (key, id = key) => ({ id, key });
export const zombie = (state, type, zone) => {
  const z = { id: `z${++state.nextId}`, type, zone };
  state.zombies.push(z);
  return z;
};
