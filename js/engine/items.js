// Objetos que se usan desde la mano y se gastan.
import { getSurvivor } from './state.js';
import { ok, fail, discard, gainXp } from './survivor.js';

export function use(state, id, slot) {
  const s = getSurvivor(state, id);
  if (s.hands[slot]?.key !== 'food') return fail('Eso no se puede usar.');
  if (s.actionsLeft < 1) return fail('No quedan acciones suficientes.');
  s.actionsLeft--;
  gainXp(state, id, 2);
  discard(state, s.hands.splice(slot, 1));
  return ok({ did: 'come y gana 2 puntos' });
}
