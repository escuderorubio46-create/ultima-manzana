import { SURVIVORS, STARTING, EQUIPMENT, SPAWN_DECK } from './content.js';
import { createRng } from './rng.js';

export function createState({ difficulty, mission, players, seed, board }) {
  if (players.length < 4 || players.length > 6) throw new Error('La partida es de 4 a 6 jugadores.');
  const state = {
    difficulty, mission, board, nextId: 0,
    players: structuredClone(players),
    decks: { seed: seed >>> 0, equipment: [], equipmentDiscard: [], spawn: [], spawnDiscard: [] },
    survivors: [], zombies: [], noise: {},
    round: 1, first: 0, turn: 0, activeSurvivor: null,
    pending: null, skillQueue: [], zphase: { queue: [], passes: [] }, spawnQueue: [], phase: 'players',
    openedRooms: [], collected: 0, activeColors: [],
    cars: (board.cars || []).map((c, i) => ({ id: `car${i}`, type: c.type, zone: c.zone, riders: [], crate: c.type === 'muscle' })), log: [], result: null,
  };
  const rng = createRng(state.decks);
  for (const [key, count] of Object.entries(EQUIPMENT))
    for (let i = 0; i < count; i++) state.decks.equipment.push({ id: `c${++state.nextId}`, key });
  rng.shuffle(state.decks.equipment);
  state.decks.spawn = rng.shuffle(SPAWN_DECK.map(c => c.id));

  const start = Object.values(board.zones).find(z => z.start).id;
  const gear = rng.shuffle([...STARTING]);
  state.survivors = SURVIVORS.map((s, i) => ({
    id: s.id, ownerId: players[i % players.length].id, zone: start, wounds: 0, xp: 0, actionsLeft: 3,
    skills: [s.skill], hands: [{ id: `s${i}`, key: gear[i] }], backpack: [], found: [],
    used: {}, searched: false, freeReorg: false, done: false,
  }));
  return state;
}

export const getSurvivor = (state, id) => state.survivors.find(s => s.id === id);
