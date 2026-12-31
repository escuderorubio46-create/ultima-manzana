import { createState } from '../engine/state.js';
import { generateBoard } from '../engine/map.js';
import { createRng } from '../engine/rng.js';
import { applyAction, reassign } from '../engine/game.js';
import { nextChapter } from '../engine/campaign.js';
import { CAMPAIGN, SURVIVORS, TEAM_SIZE } from '../engine/content.js';
import { togglePick, trimPicks, fillPicks } from '../engine/picks.js';

export const PREFIX = 'ultima-manzana-';
// Súbelo cuando un cambio deje sin sentido las partidas ya guardadas.
const SAVE_VERSION = 1;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

export function createHost({ name, ...options }) {
  const room = { version: SAVE_VERSION, code: newCode(), players: [{ id: 'p1', name: clean(name) || 'Anfitrión', connected: true }], state: null };
  return serve({ ...options, room });
}

export function resumeHost({ code, storage, ...options }) {
  const raw = storage.getItem(`um-${code}`);
  if (!raw) throw new Error('No hay ninguna partida guardada con ese código.');
  const room = JSON.parse(raw);
  // Las guardadas antes de numerar versiones son de la 1.
  room.version ??= 1;
  if (room.state && room.version !== SAVE_VERSION)
    throw new Error('Esa partida se guardó con otra versión del juego y no se puede retomar. Crea una sala nueva.');
  room.version = SAVE_VERSION;
  // Antes de empezar, los ausentes no ocupan sitio.
  if (!room.state) room.players = room.players.slice(0, 1);
  room.players.forEach((p, i) => { p.connected = i === 0; });
  return serve({ ...options, storage, room });
}

const clean = name => typeof name === 'string' ? name.trim().slice(0, 20) : '';

function serve({ peerFactory, storage, room, onState, onError = () => {}, onMark = () => {}, probeMs = 3000 }) {
  const marked = new Map();
  const suggested = new Map();
  const watching = new Map();
  const connections = new Map();
  const heard = new WeakMap();
  const probing = new Set();
  const view = you => ({ code: room.code, you, players: room.players, picks: room.picks || {}, state: room.state });
  // La semilla y el orden de las barajas solo los tiene el anfitrión.
  const redacted = you => ({ ...view(you), state: room.state && { ...room.state, decks: { ...room.state.decks, seed: 0, spawn: [], equipment: [], epic: [] } } });

  const seated = () => room.players.map(p => p.id);

  function publish() {
    if (!room.state) room.picks = trimPicks(room.picks || {}, seated());
    if (room.state) for (const p of room.state.players) p.connected = Boolean(room.players.find(x => x.id === p.id)?.connected);
    for (const [id, conn] of [...connections, ...watching]) conn.send({ t: 'state', ...redacted(id) });
    // Se guarda antes de pintar: un fallo de la interfaz no debe perder la jugada.
    try { storage.setItem(`um-${room.code}`, JSON.stringify(room)); }
    catch { onError('No se ha podido guardar la partida en este navegador.'); }
    onState(view('p1'));
  }

  const reject = (conn, message) => conn.send({ t: 'error', message, fatal: true });

  function seat(conn, player) {
    player.connected = true;
    connections.set(player.id, conn);
    conn.playerId = player.id;
    publish();
  }

  let watchers = 0;
  function watch(conn) {
    if (watching.size >= 6) return reject(conn, 'La sala está llena.');
    const id = `s${++watchers}`;
    // Quien mira no puede volver a pedir sitio por esta conexión.
    conn.watcher = true;
    watching.set(id, conn);
    conn.on('close', () => watching.delete(id));
    conn.send({ t: 'state', ...redacted(id) });
  }

  function join(conn, rawName) {
    const name = clean(rawName);
    if (!name) return reject(conn, 'Escribe un nombre.');
    let player = room.players.find(p => p.name.toLowerCase() === name.toLowerCase());
    if (player?.connected) {
      const old = connections.get(player.id);
      if (!old) return reject(conn, 'Ese nombre ya está en la sala.');
      // Se comprueba que la conexión anterior siga viva antes de rechazar.
      if (probing.has(player.id)) return reject(conn, 'Ese nombre ya está en la sala.');
      probing.add(player.id);
      conn.joining = true;
      const before = heard.get(old) || 0;
      old.send({ t: 'ping' });
      setTimeout(() => {
        probing.delete(player.id);
        conn.joining = false;
        if (conn.closed) return;
        // La sala puede haber cambiado mientras se comprobaba.
        if (connections.get(player.id) !== old) return join(conn, name);
        if ((heard.get(old) || 0) > before) return reject(conn, 'Ese nombre ya está en la sala.');
        connections.delete(player.id);
        old.close?.();
        seat(conn, player);
      }, probeMs);
      return;
    }
    if (!player) {
      // Con la partida en marcha y la mesa llena, se puede mirar.
      if (room.players.length >= 6) return room.state ? watch(conn) : reject(conn, 'La sala está llena.');
      const n = Math.max(...room.players.map(p => Number(p.id.slice(1)))) + 1;
      player = { id: `p${n}`, name, connected: true };
      // Si la partida ya está en marcha, no juega hasta que el anfitrión le pase un superviviente.
      room.players.push(player);
      // Quien vuelve a la sala recupera lo que había elegido, si sigue libre.
      // El nombre lo escribe quien entra: solo cuentan las claves propias (no «constructor»).
      const key = name.toLowerCase();
      for (const id of !room.state && Object.hasOwn(room.left || {}, key) ? room.left[key] : [])
        if (!room.picks?.[id]) room.picks = togglePick(room.picks || {}, seated(), player.id, id);
    }
    seat(conn, player);
  }

  function act(playerId, action) {
    if (!room.state) return { ok: false, error: 'La partida no ha empezado.' };
    if (action?.type === 'undo') return undo(playerId);
    const before = structuredClone(room.state);
    delete before.undo;
    delete room.state.undo;
    const result = applyAction(room.state, playerId, action);
    if (!result.ok) {
      if (room.undo) room.state.undo = room.undo.playerId;
      return result;
    }
    // Solo un movimiento que no destapa nada ni pasa el turno.
    const s = room.state;
    const calm = action.type === 'move' && !s.result && !s.pending && s.phase === 'players' && s.activeSurvivor === action.survivorId;
    room.undo = calm ? { playerId, state: before } : null;
    if (calm) s.undo = playerId;
    publish();
    return result;
  }

  function undo(playerId) {
    if (!room.undo || room.undo.playerId !== playerId) return { ok: false, error: 'No hay movimiento que deshacer.' };
    const { state } = room.undo;
    const player = state.players.find(p => p.id === playerId);
    state.log.push({ round: state.round, who: player.name, text: 'Deshace un movimiento.' });
    room.state = state;
    room.undo = null;
    publish();
    return { ok: true };
  }

  function forget() {
    room.undo = null;
    if (room.state) delete room.state.undo;
  }

  // Cada uno elige lo suyo, y solo antes de empezar.
  function pick(playerId, survivorId) {
    if (room.state || !seated().includes(playerId)) return;
    room.picks = togglePick(room.picks || {}, seated(), playerId, survivorId);
    publish();
  }

  // Señalar no es jugar: vale en cualquier momento, como mucho una vez por segundo.
  function mark(playerId, zone) {
    const player = room.players.find(p => p.id === playerId);
    if (!player || !room.state || !Object.hasOwn(room.state.board.zones, zone) || Date.now() - (marked.get(playerId) || 0) < 1000) return;
    marked.set(playerId, Date.now());
    const note = { zone, name: player.name };
    for (const conn of connections.values()) conn.send({ t: 'mark', ...note });
    onMark(note);
  }

  // Lo que opina cada uno sobre una decisión de grupo. No obliga a nada.
  function suggest(playerId, option) {
    const player = room.state?.players.find(p => p.id === playerId);
    if (!player || !room.state.pending?.options.includes(option) || Date.now() - (suggested.get(playerId) || 0) < 1000) return;
    suggested.set(playerId, Date.now());
    const note = { option, name: player.name };
    for (const conn of [...connections.values(), ...watching.values()]) conn.send({ t: 'mark', ...note });
    onMark(note);
  }

  function accept(conn) {
    conn.on('data', msg => {
      heard.set(conn, (heard.get(conn) || 0) + 1);
      // Puede haber sido sustituida por una reconexión.
      const playerId = conn.playerId && connections.get(conn.playerId) === conn ? conn.playerId : null;
      if (msg?.t === 'join' && !conn.playerId && !conn.joining && !conn.watcher) join(conn, msg.name);
      else if (msg?.t === 'mark' && playerId && typeof msg.zone === 'string') mark(playerId, msg.zone);
      else if (msg?.t === 'suggest' && playerId) suggest(playerId, msg.option);
      else if (msg?.t === 'pick' && playerId) pick(playerId, msg.id);
      else if (msg?.t === 'action' && playerId && msg.action) {
        const result = act(playerId, msg.action);
        if (!result.ok) conn.send({ t: 'error', message: result.error });
      }
    });
    conn.on('close', () => {
      conn.closed = true;
      const { playerId } = conn;
      if (!playerId || connections.get(playerId) !== conn) return;
      connections.delete(playerId);
      if (room.state) room.players.find(p => p.id === playerId).connected = false;
      else {
        const gone = room.players.find(p => p.id === playerId);
        room.left = { ...room.left, [gone.name.toLowerCase()]: Object.keys(room.picks || {}).filter(id => room.picks[id] === playerId) };
        room.players = room.players.filter(p => p !== gone);
      }
      publish();
    });
  }

  function open() {
    const peer = peerFactory(PREFIX + room.code);
    peer.on('connection', accept);
    peer.on('disconnected', () => peer.reconnect?.());
    peer.on('error', e => {
      // Tras recargar, el servidor puede tardar en liberar el código.
      if (e.type === 'unavailable-id') {
        peer.destroy?.();
        onError('El código aún está ocupado; reintentando la conexión…');
        setTimeout(open, probeMs);
      } else onError(`Problema de conexión: ${e.type || e.message || e}`);
    });
  }
  open();
  publish();

  return {
    code: room.code,
    act: action => act('p1', action),
    lobby() {
      forget();
      room.state = null;
      // Los que se fueron no guardan sitio en la sala.
      room.players = room.players.filter(p => p.connected || p.id === 'p1');
      publish();
    },
    pick: id => pick('p1', id),
    fill() {
      if (room.state) return;
      const order = createRng({ seed: Math.floor(Math.random() * 2 ** 31) }).shuffle(SURVIVORS.map(s => s.id));
      room.picks = fillPicks(room.picks || {}, seated(), order);
      publish();
    },
    mark: zone => mark('p1', zone),
    suggest: option => suggest('p1', option),
    nextChapter() {
      const s = room.state;
      const next = s?.campaign && s.result && nextChapter(s, Math.floor(Math.random() * 2 ** 31));
      if (!next) return { ok: false, error: 'No hay más capítulos.' };
      forget();
      room.state = next;
      publish();
      return { ok: true };
    },
    start({ difficulty, mission, team, options, campaign = false, seed = Math.floor(Math.random() * 2 ** 31) }) {
      const picked = Object.keys(room.picks || {}).length;
      if (picked && picked < TEAM_SIZE) return { ok: false, error: 'Faltan personajes por elegir.' };
      if (picked) team = SURVIVORS.map(s => s.id).filter(id => room.picks[id]);
      if (campaign) mission = CAMPAIGN[0];
      const board = generateBoard(difficulty, mission, createRng({ seed }));
      room.undo = null;
      // El orden de juego se sortea: ni el de llegada a la sala ni el de la lista de personajes.
      const lot = createRng({ seed: Math.floor(Math.random() * 2 ** 31) });
      const players = lot.shuffle([...room.players]);
      team = lot.shuffle([...(team || SURVIVORS.slice(0, TEAM_SIZE).map(s => s.id))]);
      room.state = createState({ difficulty, mission, players, seed: Math.floor(Math.random() * 2 ** 31), board, team, options, owners: room.picks, campaign: campaign ? { chapter: 0 } : null });
      publish();
      return { ok: true };
    },
    reassign(survivorId, playerId) {
      if (!room.state) return { ok: false, error: 'No se puede reasignar.' };
      const newcomer = room.players.find(p => p.id === playerId);
      if (newcomer && !room.state.players.some(p => p.id === playerId)) room.state.players.push({ ...newcomer });
      forget();
      const result = reassign(room.state, survivorId, playerId);
      if (result.ok) publish();
      return result;
    },
  };
}
