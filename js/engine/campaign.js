// Minicampaña: tres capítulos, cada uno un nivel más difícil; se conserva el arma principal en la mochila.
import { CAMPAIGN, WEAPONS } from './content.js';
import { createState } from './state.js';
import { generateBoard } from './map.js';
import { createRng } from './rng.js';

const LEVELS = ['easy', 'medium', 'hard'];

export function nextChapter(state, seed) {
  const won = state.result === 'won';
  const chapter = state.campaign.chapter + (won ? 1 : 0);
  if (chapter >= CAMPAIGN.length) return null;
  // Sube como mucho hasta media: las misiones de dos fases ya aprietan.
  const level = LEVELS.indexOf(state.difficulty);
  const difficulty = LEVELS[won && level < 1 ? level + 1 : level];
  const mission = CAMPAIGN[chapter];
  const next = createState({ difficulty, mission, players: state.players, seed, team: state.survivors.map(s => s.id),
    board: generateBoard(difficulty, mission, createRng({ seed })), campaign: { chapter }, options: state.options,
    owners: Object.fromEntries(state.survivors.map(s => [s.id, s.ownerId])) });
  next.survivors.forEach((s, i) => {
    const { hands, backpack } = state.survivors[i];
    // Primero la de las manos; si no hay, la de la mochila.
    const kept = [...hands, ...backpack].find(c => WEAPONS[c.key]);
    // A la mochila: el arma inicial se queda, para no perder los abrepuertas.
    if (kept) s.backpack = [{ id: `k${i}`, key: kept.key }];
  });
  return next;
}
