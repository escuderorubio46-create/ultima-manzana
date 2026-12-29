import { SURVIVORS, TEAM_SIZE, STARTING, EQUIPMENT, EXTRA_EQUIPMENT, EPIC_DECK, spawnIds, SIDE } from './content.js';
import { createRng } from './rng.js';

export function createState({ difficulty, mission, players, seed, board, team = SURVIVORS.slice(0, TEAM_SIZE).map(s => s.id), campaign = null, options = {}, owners = {} }) {
  const chosen = [...new Set(team)].map(id => SURVIVORS.find(s => s.id === id));
  if (team.length !== TEAM_SIZE || chosen.length !== TEAM_SIZE || chosen.includes(undefined)) throw new Error('Elige seis supervivientes distintos.');
  if (players.length < 1 || players.length > 6) throw new Error('La partida es de 1 a 6 jugadores.');
  const state = {
    difficulty, mission, board, nextId: 0, options: { ...options },
    players: structuredClone(players),
    decks: { seed: seed >>> 0, equipment: [], equipmentDiscard: [], spawn: [], spawnDiscard: [] },
    survivors: [], zombies: [], noise: {},
    round: 1, first: 0, turn: 0, activeSurvivor: null,
    pending: null, skillQueue: [], zphase: { queue: [], passes: [] }, spawnQueue: [], phase: 'players',
    openedRooms: [], collected: 0, crates: 0, companions: [], kills: 0, activeColors: [],
    cars: (board.cars || []).map((c, i) => ({ id: `car${i}`, type: c.type, zone: c.zone, riders: [], crate: c.type === 'muscle' })), log: [], result: null,
  };
  const rng = createRng(state.decks);
  const lists = options.extras ? [EQUIPMENT, EXTRA_EQUIPMENT] : [EQUIPMENT];
  for (const [key, count] of lists.flatMap(Object.entries))
    for (let i = 0; i < count; i++) state.decks.equipment.push({ id: `c${++state.nextId}`, key });
  rng.shuffle(state.decks.equipment);
  state.decks.epic = rng.shuffle(EPIC_DECK.map(key => ({ id: `c${++state.nextId}`, key })));
  state.decks.spawn = rng.shuffle(spawnIds(options.cards));

  const start = Object.values(board.zones).find(z => z.start).id;
  const gear = rng.shuffle([...STARTING]);
  state.survivors = chosen.map((s, i) => ({
    id: s.id, ownerId: players.some(p => p.id === owners[s.id]) ? owners[s.id] : players[i % players.length].id, zone: start, wounds: 0, xp: 0, actionsLeft: 3,
    skills: [s.skill], hands: [{ id: `s${i}`, key: gear[i] }], backpack: [], found: [],
    used: {}, searched: false, freeReorg: false, done: false,
  }));
  state.stats = Object.fromEntries(state.survivors.map(s => [s.id, { kills: 0, friendly: 0, searches: 0, abominations: 0, boxes: 0, wounds: 0 }]));
  state.first = state.turn = players.findIndex(p => p.id === state.survivors.find(v => gear[state.survivors.indexOf(v)] === 'axe').ownerId);
  // En fácil puede no salir ningún coloso: ese objetivo no toca.
  state.side = { key: rng.shuffle(Object.keys(SIDE).filter(k => k !== 'coloso' || difficulty !== 'easy'))[0], done: false };
  state.campaign = campaign;
  // El refugio ya está abierto: dentro no aparece nada de golpe.
  if (board.shelter) state.openedRooms.push(board.shelter);
  return state;
}

export const getSurvivor = (state, id) => state.survivors.find(s => s.id === id);
