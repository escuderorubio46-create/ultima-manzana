// Qué superviviente enseñan las fichas de la izquierda y la derecha.
import { nextUp, freeOrder } from '../engine/order.js';

const playing = state => state.phase === 'players' && !state.result;

// El que se despliega a la izquierda: en solitario manda el elegido, no el primero de la lista.
export function movingId(state, selected) {
  if (!playing(state)) return null;
  if (state.activeSurvivor) return state.activeSurvivor;
  if (freeOrder(state) && state.survivors.some(s => s.id === selected && !s.done)) return selected;
  return nextUp(state)?.id ?? null;
}

// El de la ficha derecha: salta a quien le toca cuando cambia; después se puede mirar otro.
export function pickSelected(state, you, { selected, turnOf }) {
  const mine = state.survivors.filter(s => s.ownerId === you);
  const next = playing(state) ? nextUp(state) : null;
  const active = mine.find(s => s.id === state.activeSurvivor);
  const out = id => ({ selected: id, turnOf: next?.id, changed: id !== selected });
  if (active) return out(active.id);
  if (next && !freeOrder(state)) {
    if (turnOf !== next.id) return out(next.id);
    if (next.ownerId !== you && state.survivors.some(s => s.id === selected)) return out(selected);
  }
  if (mine.some(s => s.id === selected && !s.done)) return out(selected);
  return out((mine.find(s => !s.done) || mine[0])?.id ?? null);
}
