// Objetos que se usan desde la mano y se gastan.
import { getSurvivor } from './state.js';
import { ok, fail, discard, gainXp, addNoise, label } from './survivor.js';
import { visibleZones } from './vision.js';
import { SURVIVORS } from './content.js';

const nameOf = id => SURVIVORS.find(d => d.id === id).name;

// Cada uno devuelve lo que se cuenta en el diario, o el motivo por el que no se puede.
const USES = {
  food: (state, s) => { gainXp(state, s.id, 2); return { did: 'come y gana 2 puntos' }; },
  // Se cura al más herido de la zona, incluido quien lo usa.
  medkit: (state, s) => {
    const hurt = state.survivors.filter(v => v.zone === s.zone && !v.escaped && v.wounds).sort((a, b) => b.wounds - a.wounds)[0];
    if (!hurt) return { error: 'Nadie está herido aquí.' };
    hurt.wounds--;
    return { did: `usa un botiquín y cura a ${nameOf(hurt.id)}` };
  },
  energy: (state, s) => { s.actionsLeft++; return { did: 'bebe y gana 1 acción', free: true }; },
  bandage: (state, s) => {
    if (!s.wounds) return { error: 'No tienes heridas.' };
    s.wounds--;
    return { did: 'se venda una herida', free: true };
  },
  smoke: (state, s) => { s.used.smoke = true; return { did: 'lanza un bote de humo', free: true }; },
  syringe: (state, s) => { gainXp(state, s.id, 3); return { did: 'se pincha y gana 3 puntos' }; },
  // No se gasta.
  whistle: (state, s) => { for (let i = 0; i < 3; i++) addNoise(state, s.zone); return { did: 'toca el silbato', keep: true }; },
  firecracker: (state, s, { zone }) => {
    const range = visibleZones(state.board, s.zone).get(zone);
    if (range === undefined || range > 1) return { error: 'No llegas a lanzarlo hasta ahí.' };
    for (let i = 0; i < 4; i++) addNoise(state, zone);
    return { did: `lanza un petardo a ${label(zone)}` };
  },
};

// Estos no gastan acción.
const FREE = ['energy', 'bandage', 'smoke'];

export function use(state, id, slot, action = {}) {
  const s = getSurvivor(state, id);
  const key = s.hands[slot]?.key;
  if (!Object.hasOwn(USES, key)) return fail('Eso no se puede usar.');
  if (!FREE.includes(key) && s.actionsLeft < 1) return fail('No quedan acciones suficientes.');
  const done = USES[key](state, s, action);
  if (done.error) return fail(done.error);
  if (!done.free) s.actionsLeft--;
  if (!done.keep) discard(state, s.hands.splice(slot, 1));
  return ok({ did: done.did });
}
