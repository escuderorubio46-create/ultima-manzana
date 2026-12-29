// Lo que acaba de pasar, encima del tablero: dados, turno, zombis y final de partida.
import { h } from './dom.js';
import { SURVIVORS, MISSIONS, SIDE, CAMPAIGN, WEAPONS, ITEMS, ZOMBIES, SPAWN_DECK, ABOMINATIONS, THRESHOLDS, cardName, maxWounds } from '../engine/content.js';
import { label } from '../engine/survivor.js';
import { icon } from './art.js';
import { survivorStats } from './recap.js';

const nameOf = id => SURVIVORS.find(d => d.id === id).name;

export function news(prev, next, you) {
  if (!prev) return { roll: null, door: null, turn: false, hurt: [], horde: [], cards: [], levels: [] };
  const mine = st => !st.result && st.players[st.turn]?.id === you;
  const shut = e => !prev.board.edges.find(p => p.a === e.a && p.b === e.b)?.open;
  const opened = next.board.edges.find(e => e.door && e.open && shut(e));
  return {
    door: opened ? opened.how || 'palanca' : null,
    roll: next.lastRoll && next.lastRoll.seq !== prev.lastRoll?.seq ? next.lastRoll : null,
    turn: mine(next) && (!mine(prev) || prev.round !== next.round),
    cards: (next.shown || []).filter(c => c.n > (prev.shown?.at(-1)?.n || 0)).map(c => c.who ? { ...c, who: nameOf(c.who) } : c),
    levels: next.survivors.flatMap(s => {
      const was = prev.survivors.find(p => p.id === s.id)?.xp ?? s.xp;
      const hit = [['red', 'habilidad roja'], ['orange', 'habilidad naranja'], ['yellow', '+1 acción']].find(([k]) => was < THRESHOLDS[k] && s.xp >= THRESHOLDS[k]);
      return hit ? [`¡${nameOf(s.id)} sube de nivel! ${hit[1]}`] : [];
    }),
    hurt: next.survivors.filter(s => s.wounds > (prev.survivors.find(p => p.id === s.id)?.wounds ?? s.wounds)).map(s => nameOf(s.id)),
    horde: next.log.slice(prev.log.length)
      .filter(e => ['Zombis', 'Aparición'].includes(e.who) && !e.text.includes('no sale nada')).map(e => e.text),
  };
}

let layer, audio;
export const muted = () => localStorage.getItem('um-mute') === '1';
export const toggleMute = () => localStorage.setItem('um-mute', muted() ? '0' : '1');

// Sonidos sintetizados: [frecuencia, duración, retardo, forma].
const SOUNDS = {
  turn: [[523, 0.14, 0, 'triangle'], [784, 0.22, 0.14, 'triangle']],
  hurt: [[110, 0.35, 0, 'sawtooth']],
  horde: [[85, 0.6, 0, 'sawtooth'], [68, 0.7, 0.3, 'sawtooth']],
  mark: [[880, 0.08, 0, 'sine'], [1175, 0.1, 0.09, 'sine']],
};
export const volume = () => Number(localStorage.getItem('um-vol') ?? 50);
export const setVolume = v => localStorage.setItem('um-vol', String(v));

// Efectos generados con ElevenLabs. De cada archivo de snd/ suenan solo los trozos
// [segundo de inicio, duración], seguidos: así se saltan los silencios y el soplido.
const cut = (file, ...cuts) => ({ file, cuts });
export const SAMPLES = {
  disparo: cut('disparo', [0, 0.6]),
  escopetazo: cut('escopeta', [0.5, 1.2]),
  francotirador: cut('francotirador', [0, 1.1]),
  golpe: cut('golpe', [0.6, 0.22], [1.4, 0.26], [2.29, 0.3]),
  sierra: cut('motosierra', [0.08, 0.85]),
  ganzua: cut('ganzua', [0.3, 0.35], [2.1, 0.7], [3.3, 0.4]),
  palanca: cut('palanca', [0.85, 0.45], [3.9, 0.5]),
  hacha: cut('hacha', [0.2, 0.55], [1.4, 0.65], [2.5, 0.9]),
  atropello: cut('atropello', [0.7, 2.35], [3.25, 0.7]),
};

const clips = {};
const clip = file => clips[file] ||= fetch(new URL(`../../snd/${file}.mp3`, import.meta.url))
  .then(r => r.arrayBuffer()).then(data => audio.decodeAudioData(data))
  .catch(error => { delete clips[file]; throw error; });

async function sample(name, after) {
  const { file, cuts } = SAMPLES[name], buffer = await clip(file);
  let at = audio.currentTime + after;
  for (const [offset, length] of cuts) {
    const source = audio.createBufferSource(), gain = audio.createGain(), level = volume() / 100;
    source.buffer = buffer;
    // Entrada y salida suaves para que el corte no chasquee.
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.005);
    gain.gain.setValueAtTime(level, at + length - 0.08);
    gain.gain.linearRampToValueAtTime(0, at + length);
    source.connect(gain).connect(audio.destination);
    source.start(at, offset, length);
    at += length - 0.02;
  }
}

function play(name, after = 0) {
  if (muted() || !volume() || !window.AudioContext) return;
  audio ||= new AudioContext();
  if (SAMPLES[name]) return void sample(name, after).catch(() => {});
  for (const [freq, length, delay, type] of SOUNDS[name]) {
    const osc = audio.createOscillator(), gain = audio.createGain(), at = audio.currentTime + after + delay;
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.14 * volume() / 100, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + length);
  }
}

// Qué suena al tirar los dados, según con qué se ataca.
export function rollSound({ weapon, ranged }) {
  if (weapon === 'Coche') return 'atropello';
  const def = Object.values(WEAPONS).find(w => w.name === weapon);
  if (def === WEAPONS.chainsaw || def === WEAPONS.cutter) return 'sierra';
  if (ranged && def?.sniper) return 'francotirador';
  if (ranged && def?.ammo) return def.ammo === 'shells' ? 'escopetazo' : 'disparo';
  return 'golpe';
}

function flash(node, ms) {
  layer ||= document.body.appendChild(h('div', { class: 'fx' }));
  layer.querySelector(`.${node.className}`)?.remove();
  layer.appendChild(node);
  setTimeout(() => node.remove(), ms);
}

// Los aciertos son siempre los dados más altos.
const faces = (rolls, hits) => h('div', { class: 'dice' },
  [...rolls].sort((a, b) => b - a).map((n, i) => h('span', { class: i < hits ? 'die hit' : 'die' }, String(n))));
const outcome = ({ killed, hits }, need) => h('div', {}, killed.length ? `Cae: ${killed.join(', ')}` : hits ? 'Aciertos sin bajas' : `Fallo${need ? ` (hacía falta ${need}+)` : ''}`);

function dice(roll) {
  return h('div', { class: 'fx-roll' },
    h('div', {}, `${roll.who} · ${roll.weapon}`),
    // El atropello tira por cada zona: los aciertos de una no sirven en la otra.
    roll.zones?.length ? roll.zones.map(z => h('div', { class: 'tramo' }, h('b', {}, label(z.zone)), faces(z.rolls, z.hits), outcome(z, roll.need)))
      : [faces(roll.rolls, roll.hits), outcome(roll, roll.need)],
    roll.friendly.length ? h('div', { class: 'bad' }, `¡Herido: ${roll.friendly.join(', ')}!`) : null);
}

export const ping = () => play('mark');

// Títulos de broma para comentar la partida.
export function titles(stats) {
  const top = (key, label) => {
    const [id, v] = Object.entries(stats).sort((a, b) => b[1][key] - a[1][key])[0] || [];
    return v?.[key] ? `${label}: ${nameOf(id)} (${v[key]})` : null;
  };
  return [top('kills', 'Exterminador'), top('searches', 'Rebuscacajones'), top('friendly', 'Peligro para sus amigos')].filter(Boolean);
}

const RECORDS = 'um-records';
export const records = storage => { try { return JSON.parse(storage.getItem(RECORDS)) || []; } catch { return []; } };
export function saveRecord(storage, state) {
  if (state.result !== 'won') return;
  const entry = { mission: state.mission, difficulty: state.difficulty, rounds: state.round };
  const best = [...records(storage), entry].sort((a, b) => a.rounds - b.rounds);
  // Se guarda la mejor marca de cada misión y dificultad.
  const seen = new Set();
  try { storage.setItem(RECORDS, JSON.stringify(best.filter(r => !seen.has(r.mission + r.difficulty) && seen.add(r.mission + r.difficulty)))); } catch { /* sin sitio */ }
}

const LEVELS = { blue: 'Azul', yellow: 'Amarillo', orange: 'Naranja', red: 'Rojo' };

function carta(c) {
  if (c.kind === 'find') {
    const w = WEAPONS[c.key];
    return h('div', { class: 'fx-carta find' }, h('small', {}, `${c.who} encuentra`), h('b', {}, cardName(c.key)), icon(c.key, 72),
      h('span', {}, w ? `${w.dice} dado(s), ${w.acc}+, daño ${w.dmg}${w.opens ? ', abre puertas' : ''}${w.dual ? ', dual' : ''}${w.noisy ? ', ruidosa' : ''}` : ITEMS[c.key]?.text || ''));
  }
  const card = SPAWN_DECK[c.card], extra = card.kind === 'extra';
  return h('div', { class: `fx-carta spawn ${card.kind}` }, h('small', {}, `Entra por ${label(c.zone)}`),
    h('b', {}, card.kind === 'none' ? 'Nada' : c.variant ? ABOMINATIONS[c.variant].name : ZOMBIES[card.type].name),
    card.kind === 'none' ? null : icon(c.variant || card.type, 56),
    c.note ? h('em', {}, c.note) : null,
    card.kind === 'rush' ? h('em', {}, '¡Atacan ya!') : extra ? h('em', {}, 'Activación extra (azul: nada)') : null,
    extra || c.note || card.kind === 'colossus' || card.kind === 'none' ? null : h('ul', {}, Object.entries(card.n).reverse().map(([k, v]) => h('li', { class: k === c.level ? `${k} on` : k }, `${LEVELS[k]}: ${v}`))));
}

function cards(list) {
  const node = h('div', { class: 'fx-cartas', title: 'Pulsa para cerrar', onclick: () => node.remove() }, list.slice(-6).map(carta));
  return node;
}

export function show(n, playerName) {
  if (n.cards?.length) flash(cards(n.cards), 6500);
  if (n.door) play(n.door);
  if (n.roll) { flash(dice(n.roll), 3800); play(rollSound(n.roll)); }
  if (n.levels?.length) {
    flash(h('div', { class: 'fx-nivel' }, n.levels.map(t => h('div', {}, t))), 3500);
    play('turn');
  }
  if (n.horde.length) {
    flash(h('div', { class: 'fx-horde' }, h('h3', {}, 'Los zombis'), n.horde.slice(-6).map(t => h('div', {}, t))), 5500);
    play('horde');
  }
  if (n.hurt.length) {
    flash(h('div', { class: 'fx-hurt' }, h('span', {}, `Herida: ${n.hurt.join(', ')}`)), 1600);
    play('hurt');
  }
  if (n.turn) { flash(h('div', { class: 'fx-turn' }, `Te toca, ${playerName}`), 1800); play('turn'); }
  document.title = n.turn ? '● Te toca — Última Manzana' : document.title;
}

export function endScreen(state, { onLobby, onClose, onNext, onExit, storage }) {
  const rows = survivorStats(state);
  const won = state.result === 'won';
  const chapter = state.campaign?.chapter, more = state.campaign && (!won || chapter + 1 < CAMPAIGN.length);
  const best = storage && records(storage).find(r => r.mission === state.mission && r.difficulty === state.difficulty);
  return h('div', { class: 'fx-end' }, h('div', { class: 'box' },
    h('h1', {}, won ? 'Victoria' : 'Derrota'),
    h('p', {}, won ? `Misión cumplida en ${state.round} rondas.` : `Ha caído ${state.survivors.filter(s => s.wounds >= maxWounds(s.id)).map(s => nameOf(s.id)).join(' y ') || 'un superviviente'} en la ronda ${state.round}.`),
    state.campaign ? h('p', {}, `Campaña, capítulo ${chapter + 1} de ${CAMPAIGN.length}${won && !more ? ': ¡completada!' : ''}`) : null,
    // Cifras de la partida entera.
    h('div', { class: 'totales' }, [[state.round, 'rondas'], [state.kills, 'zombis caídos'], [rows.reduce((n, r) => n + r.boxes, 0), 'objetivos cogidos'], [rows.reduce((n, r) => n + r.friendly, 0), 'fuego amigo']]
      .map(([n, t]) => h('span', {}, h('b', {}, String(n)), h('small', {}, t)))),
    h('table', { class: 'marcador' },
      h('tr', {}, ['Superviviente', 'Bajas', 'Puntos', 'Objetivos', 'Búsquedas', 'Heridas', 'Fuego amigo'].map(t => h('th', {}, t))),
      rows.map(r => h('tr', {}, h('td', {}, icon(r.id, 34), h('span', {}, h('b', {}, nameOf(r.id)), h('small', {}, r.player))),
        [r.kills, r.xp, r.boxes, r.searches, r.wounds, r.friendly].map(v => h('td', {}, String(v)))))),
    titles(state.stats || {}).map(t => h('p', { class: 'title-award' }, t)),
    state.side ? h('p', {}, `Objetivo secundario ${state.side.done ? 'cumplido' : 'sin cumplir'}: ${SIDE[state.side.key]}`) : null,
    best ? h('p', {}, `Récord de ${MISSIONS[state.mission].name}: ${best.rounds} rondas`) : null,
    more && onNext ? h('button', { onclick: onNext }, won ? 'Siguiente capítulo' : 'Repetir capítulo') : null,
    onLobby ? h('button', { onclick: onLobby }, 'Volver a la sala') : h('p', {}, 'El anfitrión puede volver a la sala.'),
    h('div', { class: 'botones' }, h('button', { class: 'quiet', onclick: onClose }, 'Ver el tablero'),
      h('button', { class: 'quiet', onclick: onExit }, 'Salir al menú principal'))));
}
