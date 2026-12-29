// Quién lleva a quién, elegido en la sala. Los seis se reparten por igual: si no salen las cuentas, los primeros en pedirlo llevan uno más.
import { SURVIVORS, TEAM_SIZE } from './content.js';

const count = (picks, player) => Object.values(picks).filter(p => p === player).length;

export function canPick(picks, players, player) {
  const base = Math.floor(TEAM_SIZE / players.length), extra = TEAM_SIZE % players.length;
  const mine = count(picks, player);
  if (Object.keys(picks).length >= TEAM_SIZE || !players.includes(player)) return false;
  return mine < base || (mine === base && players.filter(p => count(picks, p) > base).length < extra);
}

export function togglePick(picks, players, player, id) {
  if (picks[id] === player) return Object.fromEntries(Object.entries(picks).filter(([k]) => k !== id));
  if (picks[id] || !SURVIVORS.some(s => s.id === id) || !canPick(picks, players, player)) return picks;
  return { ...picks, [id]: player };
}

// Al cambiar quién está en la sala, se sueltan los últimos elegidos que ya no caben.
export function trimPicks(picks, players) {
  return Object.entries(picks).reduce((kept, [id, player]) => (canPick(kept, players, player) ? { ...kept, [id]: player } : kept), {});
}

// Completa el equipo con los de la lista, dando siempre al que menos lleva.
export function fillPicks(picks, players, order) {
  return order.reduce((all, id) => {
    const next = [...players].sort((a, b) => count(all, a) - count(all, b)).find(p => canPick(all, players, p));
    return next && !all[id] ? { ...all, [id]: next } : all;
  }, picks);
}
