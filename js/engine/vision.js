import { neighbors } from './map.js';

// Devuelve Map<zoneId, alcance> de lo que se ve desde una zona.
export function visibleZones(board, fromId, home = false) {
  const from = board.zones[fromId];
  const seen = new Map([[fromId, 0]]);
  const passable = id => neighbors(board, id).filter(n => !n.edge.door || n.edge.open).map(n => n.id);
  const add = (zone, range) => { if (!zone.dark || range <= 1) seen.set(zone.id, range); };
  if (from.kind === 'building') {
    for (const id of passable(fromId)) {
      let current = board.zones[id];
      add(current, 1);
      if (current.kind === 'building') {
        // Defensor del hogar: dentro de un edificio se sigue viendo en línea recta.
        const dx = current.x - from.x, dy = current.y - from.y;
        for (let range = 2; home; range++) {
          const next = board.zones[`${current.x + dx},${current.y + dy}`];
          if (!next || next.kind !== 'building' || !passable(current.id).includes(next.id)) break;
          seen.set(next.id, range);
          current = next;
        }
        continue;
      }
      // Por una salida a la calle se sigue viendo en línea recta.
      const dx = current.x - from.x, dy = current.y - from.y;
      for (let range = 2; ; range++) {
        const next = board.zones[`${current.x + dx},${current.y + dy}`];
        if (!next || next.kind === 'building' || !passable(current.id).includes(next.id)) break;
        add(next, range);
        current = next;
      }
    }
    return seen;
  }
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let current = from;
    for (let range = 1; ; range++) {
      const next = board.zones[`${current.x + dx},${current.y + dy}`];
      if (!next || !passable(current.id).includes(next.id)) break;
      add(next, range);
      if (next.kind === 'building') break;
      current = next;
    }
  }
  return seen;
}
