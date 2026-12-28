import { h } from './dom.js';
import { createHost, resumeHost } from '../net/host.js';
import { joinRoom } from '../net/guest.js';
import { localPeerFactory } from '../net/local.js';
import { renderEntry, renderLobby } from './lobby.js';
import { renderBoard } from './board.js';
import { renderSide, renderCards, renderLog, preferred } from './panel.js';
import { legalTargets } from './targets.js';

const root = document.getElementById('app');
const notice = document.getElementById('notice');
const local = new URLSearchParams(location.search).has('local');
const peerFactory = local ? localPeerFactory : id => new window.Peer(id);
// Cada pestaña del modo local necesita su propio nombre de partida; el guardado es común.
const storage = localStorage;

let session = null, view = null, timer;
const ui = { selected: null, mode: null, slot: 0, prefer: '', choices: {}, partner: null, give: [], take: [], trading: false };

function warn(message, sticky = false) {
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(timer);
  if (!sticky) timer = setTimeout(() => { notice.hidden = true; }, 4000);
}
const onError = message => warn(message, /conexión/.test(message));
const onState = next => {
  view = next;
  if (/conex/i.test(notice.textContent)) notice.hidden = true;
  render();
};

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

function render() {
  if (!view) return;
  const { state, you } = view;
  if (!state) {
    return renderLobby(root, view, { start: config => { const r = session.start(config); if (!r.ok) warn(r.error); } });
  }
  const mine = state.survivors.filter(s => s.ownerId === you);
  const active = mine.find(s => s.id === state.activeSurvivor);
  if (active) ui.selected = active.id;
  else if (!mine.some(s => s.id === ui.selected && !s.done)) ui.selected = (mine.find(s => !s.done) || mine[0])?.id ?? null;

  let targets = { zones: [], paths: {} };
  const extra = ui.mode === 'ranged' ? { slot: ui.slot } : {};
  if (ui.mode && ui.selected) targets = legalTargets(state, you, ui.selected, ui.mode, extra);
  // Lanzar o disparar donde hay compañeros se confirma: no hay deshacer.
  const risky = zone => (ui.mode === 'drive' && targets.paths[zone]?.length === 2
    && targets.paths[zone].some(p => state.zombies.some(q => q.zone === p) && state.survivors.some(s => s.zone === p && !state.cars.some(c => c.riders.includes(s.id)))))
    || ['molotov', 'ranged'].includes(ui.mode) && state.survivors.some(s => s.zone === zone && (ui.mode === 'molotov' || s.id !== ui.selected));
  const pick = zone => (!risky(zone) || confirm(ui.mode === 'drive' ? 'Hay compañeros a pie en el camino: puedes herirlos. ¿Conducir?' : ui.mode === 'molotov' ? 'Hay supervivientes en esa zona: morirán. ¿Lanzar?' : 'Hay compañeros en esa zona: los fallos les herirán. ¿Disparar?')) && send({ type: ui.mode, survivorId: ui.selected, zone, path: targets.paths[zone], slot: ui.slot,
    targetIds: preferred(state, zone, ui.prefer) });

  const map = h('div', { class: 'map' });
  renderBoard(map, state, new Set(targets.zones), pick);
  const log = renderLog(state, download);
  root.replaceChildren(h('div', { class: 'game' },
    map,
    h('div', { class: 'cards' }, renderCards(view, ui, { setUi, reassign: (s, p) => session.reassign(s, p) })),
    h('div', { class: 'side' }, renderSide(view, ui, { send, setUi }), log),
  ));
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

renderEntry(root, {
  create: name => host(() => createHost({ peerFactory, storage, name, onState, onError })),
  resume: code => host(() => resumeHost({ peerFactory, storage, code, onState, onError })),
  join: (name, code) => {
    if (!ready()) return;
    session?.leave?.();
    session = joinRoom({ peerFactory, code, name, onState, onError });
  },
});
