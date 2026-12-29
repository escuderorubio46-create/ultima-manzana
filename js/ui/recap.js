// Cuentas y textos para releer lo que ha pasado. No cambian ninguna regla.
import { SURVIVORS } from '../engine/content.js';

export function zombieRecap(log) {
  const from = log.findLastIndex(e => e.who === 'Partida' && e.text === 'Turno de los zombis.');
  if (from < 0) return [];
  const rest = log.slice(from + 1);
  const end = rest.findIndex(e => e.who === 'Partida' && e.text.startsWith('Comienza la ronda'));
  return end < 0 ? rest : rest.slice(0, end);
}

// Lo que hizo cada superviviente, del más matón al menos.
export function survivorStats(state) {
  return state.survivors.map(s => {
    const tally = key => state.stats?.[s.id]?.[key] || 0;
    return { id: s.id, player: state.players.find(p => p.id === s.ownerId)?.name || '', xp: s.xp, wounds: s.wounds,
      kills: tally('kills'), friendly: tally('friendly'), boxes: tally('boxes'), searches: tally('searches') };
  }).sort((a, b) => b.kills - a.kills || b.xp - a.xp);
}

export function inviteLink(href, code) {
  const url = new URL(href);
  const local = url.searchParams.has('local');
  url.search = '';
  url.hash = '';
  if (local) url.searchParams.set('local', '1');
  url.searchParams.set('sala', code);
  return url.href;
}

const VERBS = { move: 'se mueve', door: 'abre puerta', search: 'busca', melee: 'golpea', ranged: 'dispara', molotov: 'lanza un cóctel',
  noise: 'hace ruido', objective: 'coge objetivo', drive: 'conduce', trade: 'intercambia' };
export function lastMoveText({ who, type }) {
  const name = SURVIVORS.find(d => d.id === who)?.name || '';
  return VERBS[type] ? `${name} ${VERBS[type]}` : name;
}
