import { pickSelected } from './select.js';
import { fallen, strike } from './anim.js';
import { h } from './dom.js';
import { createHost, resumeHost } from '../net/host.js';
import { joinRoom } from '../net/guest.js';
import { loadIce } from '../net/ice.js';
import { localPeerFactory } from '../net/local.js';
import { renderEntry, renderLobby } from './lobby.js';
import { renderBoard } from './board.js';
import { renderTop, renderSide, renderCards, renderLog, preferred } from './panel.js';
import { legalTargets } from './targets.js';
import { news, show, endScreen, ping, saveRecord } from './fx.js';
import { keyAction } from './keys.js';
import { applyTextSize } from './prefs.js';
import { zombieIntent } from '../engine/zombies.js';
import { canStray } from '../engine/survivor.js';

const root = document.getElementById('app');
const notice = document.getElementById('notice');
const local = new URLSearchParams(location.search).has('local');
let ice, connecting = false;
const peerFactory = local ? localPeerFactory : id => new window.Peer(id, ice);
// Cada pestaña del modo local necesita su propio nombre de partida; el guardado es común.
const storage = localStorage;

let session = null, view = null, timer, closedEnd = false;
const ui = { selected: null, mode: null, slot: 0, prefer: '', choices: {}, partner: null, give: [], take: [], trading: false, intent: false, hints: {}, hintsFor: '', replay: null };
let marks = [], recorded = '';
const onMark = note => {
  if (note.option !== undefined) {
    ui.hints = { ...ui.hints, [note.name]: note.option };
    return render();
  }
  const mark = { ...note };
  marks = [...marks.filter(x => x.name !== note.name), mark];
  ping();
  render();
  setTimeout(() => { marks = marks.filter(x => x !== mark); render(); }, 4000);
};

function warn(message, sticky = false) {
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(timer);
  if (!sticky) timer = setTimeout(() => { notice.hidden = true; }, 4000);
}
const onError = message => warn(message, /conexión/.test(message));
const onState = next => {
  // Copia: el anfitrión entrega el mismo objeto que luego modifica.
  const snapshot = next.state && structuredClone(next.state);
  const fresh = snapshot && news(seen, snapshot, next.you);
  seen = snapshot;
  view = next;
  if (!snapshot?.result) closedEnd = false;
  if (/conex/i.test(notice.textContent)) notice.hidden = true;
  render();
  if (fresh) show(fresh, next.players.find(p => p.id === next.you)?.name || '');
};

let seen = null;

function send(action) {
  ui.mode = null;
  const seenRenders = renders;
  const result = session.act(action);
  if (result && !result.ok) warn(result.error);
  // El anfitrión ya ha pintado al publicar; pintar otra vez cortaría las animaciones.
  if (renders === seenRenders) render();
}
const setUi = changes => { Object.assign(ui, changes); render(); };

// Recargar cierra las conexiones; la partida del anfitrión queda guardada para retomarla.
function leave() {
  const hosting = view?.you === 'p1' && view.players.length > 1;
  const playing = view?.state && !view.state.result;
  const ask = hosting ? 'Eres el anfitrión: si sales, los demás se quedan sin partida hasta que la retomes. ¿Salir?'
    : playing ? '¿Salir al menú principal? Podrás volver a entrar.' : null;
  if (ask && !confirm(ask)) return;
  location.assign(location.pathname + (local ? '?local=1' : ''));
}

function download() {
  const text = view.state.log.map(e => `Ronda ${e.round} | ${e.who}: ${e.text}`).join('\n');
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: 'ultima-manzana-registro.txt' });
  a.click();
  URL.revokeObjectURL(a.href);
}

function glide(map, old) {
  if (!old.size || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const e of map.querySelectorAll('[data-id]')) {
    const from = old.get(e.dataset.id);
    if (!from) e.animate([{ opacity: 0 }, { opacity: 1 }], 600);
    else if (from[0] !== +e.dataset.x || from[1] !== +e.dataset.y)
      e.animate([{ transform: `translate(${from[0] - e.dataset.x}px, ${from[1] - e.dataset.y}px)` }, { transform: 'translate(0px, 0px)' }], { duration: 450, easing: 'ease-in-out' });
  }
}

let playing, struck = null, renders = 0;
// Recorre los pasos uno a uno; cualquiera puede saltarlo.
function replay(index) {
  clearTimeout(playing);
  const steps = view.state?.replay?.steps || [];
  ui.replay = index === null || index >= steps.length ? null : Math.max(0, index);
  if (ui.replay !== null) playing = setTimeout(() => replay(ui.replay + 1), 1800);
  render();
}

const replayBar = (steps, step) => h('div', { class: 'repeticion' },
  h('b', {}, `Turno zombi: ${ui.replay + 1} de ${steps.length}`), h('span', {}, step.text),
  h('button', { onclick: () => replay(ui.replay + 1) }, 'Siguiente'), h('button', { onclick: () => replay(null) }, 'Saltar'));

function render() {
  if (!view) return;
  renders++;
  const { state, you } = view;
  if (!state) {
    document.querySelector('.fx-end')?.remove();
    return renderLobby(root, view, { start: config => { const r = session.start(config); if (!r.ok) warn(r.error); },
      pick: id => session.pick(id), fill: () => session.fill(), leave });
  }
  const pickedNow = pickSelected(state, you, ui);
  if (pickedNow.changed) ui.mode = null;
  Object.assign(ui, { selected: pickedNow.selected, turnOf: pickedNow.turnOf });
  // Las sugerencias caducan con la decisión.
  const asking = state.pending ? `${state.pending.kind}-${state.pending.options.join()}-${state.pending.count}` : '';
  if (asking !== ui.hintsFor) Object.assign(ui, { hints: {}, hintsFor: asking });
  let targets = { zones: [], paths: {} };
  const extra = ['ranged', 'use'].includes(ui.mode) ? { slot: ui.slot } : {};
  if (ui.mode && ui.selected) targets = legalTargets(state, you, ui.selected, ui.mode, extra);
  // Lanzar o disparar donde hay compañeros se confirma: no hay deshacer.
  const risky = zone => (ui.mode === 'drive' && targets.paths[zone]?.length === 2
    && targets.paths[zone].some(p => state.zombies.some(q => q.zone === p) && state.survivors.some(s => s.zone === p && !state.cars.some(c => c.riders.includes(s.id)))))
    || (ui.mode === 'molotov' && state.survivors.some(s => !s.escaped && s.zone === zone))
    || (ui.mode === 'ranged' && canStray(state, ui.selected, ui.slot, zone));
  const pick = zone => (!risky(zone) || confirm(ui.mode === 'drive' ? 'Hay compañeros a pie en el camino: puedes herirlos. ¿Conducir?' : ui.mode === 'molotov' ? 'Hay supervivientes en esa zona: morirán. ¿Lanzar?' : 'Hay compañeros en esa zona: los fallos les herirán. ¿Disparar?')) && send({ type: ui.mode, survivorId: ui.selected, zone, path: targets.paths[zone], slot: ui.slot,
    targetIds: preferred(state, zone, ui.prefer) });

  // Posiciones anteriores, para que las fichas se deslicen en lugar de saltar.
  const old = new Map([...root.querySelectorAll('.map [data-id]')].map(e => [e.dataset.id, [+e.dataset.x, +e.dataset.y]]));
  const before = [...root.querySelectorAll('.map [data-id]')];
  const map = h('div', { class: 'map' });
  const step = ui.replay === null ? null : state.replay?.steps[ui.replay];
  const intent = step ? [step] : ui.intent && !state.result ? zombieIntent(state) : null;
  renderBoard(map, state, new Set(targets.zones), pick, { intent, marks, onMark: zone => session.mark(zone) });
  const log = renderLog(state, download);
  root.replaceChildren(h('div', { class: 'game mesa' },
    h('header', { class: 'hud-top' }, renderTop(view, ui, { setUi, replay, leave, summary: () => { closedEnd = false; render(); } })),
    h('div', { class: 'rail' }, renderCards(view, ui, { setUi, reassign: (s, p) => session.reassign(s, p) })),
    h('div', { class: 'tablero' }, map, step ? replayBar(state.replay.steps, step) : null),
    h('aside', { class: 'sheet' }, h('div', { class: 'sheet-scroll' }, renderSide(view, ui, { send, setUi, suggest: o => session.suggest(o) })), log),
  ));
  glide(map, old);
  root.querySelector('.rail .ahora')?.scrollIntoView({ block: 'nearest' });
  fallen(map, before);
  // Cada tirada se anima una sola vez; la primera que se recibe ya había pasado.
  const roll = state.lastRoll;
  if (struck !== null && roll && roll.seq !== struck) strike(map, state.board, roll);
  struck = roll?.seq || 0;
  document.querySelector('.fx-end')?.remove();
  const game = `${view.code}-${state.decks.spawnDiscard.length}-${state.round}-${state.mission}`;
  if (state.result && recorded !== game) { recorded = game; saveRecord(storage, state); }
  if (state.result && !closedEnd) document.body.appendChild(endScreen(state, { storage, onExit: leave,
    onNext: session?.nextChapter ? () => { const r = session.nextChapter(); if (!r.ok) warn(r.error); } : null,
    onLobby: session?.lobby ? () => session.lobby() : null, onClose: () => { closedEnd = true; render(); } }));
  if (!state.result && state.players[state.turn].id !== you) document.title = 'Última Manzana';
}

function ready() {
  if (local || window.Peer) return true;
  warn('Falta vendor/peerjs.min.js: la conexión por internet no está disponible. Usa ?local=1 para probar.', true);
  return false;
}

// Las credenciales caducan: se piden al entrar en la sala, y una sola vez aunque se pulse dos.
async function online(start) {
  if (!ready() || connecting) return;
  connecting = true;
  if (!local) ice = await loadIce();
  connecting = false;
  start();
}

function host(start) {
  try {
    session = start();
    storage.setItem('um-last', session.code);
    render();
  } catch (e) { warn(e.message); }
}

addEventListener('keydown', e => {
  const wanted = keyAction(e);
  if (!wanted || !view?.state || document.querySelector('dialog[open]')) return;
  if (wanted === 'cancel') return setUi({ mode: null });
  const button = root.querySelector(`[data-key="${wanted}"]:not(:disabled)`);
  if (button) { e.preventDefault(); button.click(); }
});

applyTextSize();
renderEntry(root, {
  create: name => online(() => host(() => createHost({ peerFactory, storage, name, onState, onError, onMark }))),
  resume: code => online(() => host(() => resumeHost({ peerFactory, storage, code, onState, onError, onMark }))),
  join: (name, code) => online(() => {
    session?.leave?.();
    session = joinRoom({ peerFactory, code, name, onState, onError, onMark });
  }),
});
