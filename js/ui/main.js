import { h } from './dom.js';
import { createHost, resumeHost } from '../net/host.js';
import { joinRoom } from '../net/guest.js';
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
const peerFactory = local ? localPeerFactory : id => new window.Peer(id);
// Cada pestaña del modo local necesita su propio nombre de partida; el guardado es común.
const storage = localStorage;

let session = null, view = null, timer, closedEnd = false;
const ui = { selected: null, mode: null, slot: 0, prefer: '', choices: {}, partner: null, give: [], take: [], trading: false, intent: false, hints: {}, hintsFor: '' };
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
  const result = session.act(action);
  if (result && !result.ok) warn(result.error);
  render();
}
const setUi = changes => { Object.assign(ui, changes); render(); };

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

function render() {
  if (!view) return;
  const { state, you } = view;
  if (!state) {
    document.querySelector('.fx-end')?.remove();
    return renderLobby(root, view, { start: config => { const r = session.start(config); if (!r.ok) warn(r.error); },
      pick: id => session.pick(id), fill: () => session.fill() });
  }
  const mine = state.survivors.filter(s => s.ownerId === you);
  const active = mine.find(s => s.id === state.activeSurvivor);
  if (active) ui.selected = active.id;
  else if (!mine.some(s => s.id === ui.selected && !s.done)) ui.selected = (mine.find(s => !s.done) || mine[0])?.id ?? null;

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
  const map = h('div', { class: 'map' });
  renderBoard(map, state, new Set(targets.zones), pick, { intent: ui.intent && !state.result ? zombieIntent(state) : null, marks, onMark: zone => session.mark(zone) });
  const log = renderLog(state, download);
  root.replaceChildren(h('div', { class: 'game mesa' },
    h('header', { class: 'hud-top' }, renderTop(view, ui, { setUi })),
    h('div', { class: 'rail' }, renderCards(view, ui, { setUi, reassign: (s, p) => session.reassign(s, p) })),
    map,
    h('aside', { class: 'sheet' }, h('div', { class: 'sheet-scroll' }, renderSide(view, ui, { send, setUi, suggest: o => session.suggest(o) })), log),
  ));
  glide(map, old);
  document.querySelector('.fx-end')?.remove();
  const game = `${view.code}-${state.decks.spawnDiscard.length}-${state.round}-${state.mission}`;
  if (state.result && recorded !== game) { recorded = game; saveRecord(storage, state); }
  if (state.result && !closedEnd) document.body.appendChild(endScreen(state, { storage,
    onNext: session.nextChapter ? () => { const r = session.nextChapter(); if (!r.ok) warn(r.error); } : null,
    onLobby: session.lobby ? () => session.lobby() : null, onClose: () => { closedEnd = true; render(); } }));
  if (!state.result && state.players[state.turn].id !== you) document.title = 'Última Manzana';
}

function ready() {
  if (local || window.Peer) return true;
  warn('Falta vendor/peerjs.min.js: la conexión por internet no está disponible. Usa ?local=1 para probar.', true);
  return false;
}

function host(start) {
  if (!ready()) return;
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
  create: name => host(() => createHost({ peerFactory, storage, name, onState, onError, onMark })),
  resume: code => host(() => resumeHost({ peerFactory, storage, code, onState, onError, onMark })),
  join: (name, code) => {
    if (!ready()) return;
    session?.leave?.();
    session = joinRoom({ peerFactory, code, name, onState, onError, onMark });
  },
});
