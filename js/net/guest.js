import { PREFIX } from './host.js';

const LOST = 'Se ha perdido la conexión con el anfitrión';
const GIVE_UP = `${LOST}. Recarga y vuelve a entrar con el mismo nombre.`;

export function joinRoom({ peerFactory, code, name, onState, onError, onMark = () => {}, timeoutMs = 15000, retryMs = 3000, retries = 20 }) {
  let peer, conn, timer, retry, left = false, joined = false, tries = 0;

  // Cada intento usa un par nuevo; lo que llegue de uno anterior ya no cuenta.
  function open() {
    const mine = peer = peerFactory();
    let live = false;
    const current = () => !left && peer === mine;
    const fail = message => {
      if (!current()) return;
      clearTimeout(timer);
      if (joined) again(); else onError(message);
    };
    timer = setTimeout(() => fail('No se consigue la conexión con la sala. Puede que tu red la bloquee: prueba con otra red.'), timeoutMs);
    mine.on('error', e => {
      // Con la sala ya conectada, un fallo del servidor de presentación no corta la partida.
      if (live && e.type !== 'peer-unavailable') return;
      fail(e.type === 'peer-unavailable' ? 'No existe ninguna sala con ese código.' : `Problema de conexión: ${e.type || e.message || e}`);
    });
    mine.on('open', () => {
      if (!current()) return;
      const link = conn = mine.connect(PREFIX + code.trim().toUpperCase(), { reliable: true });
      link.on('open', () => link.send({ t: 'join', name }));
      link.on('error', e => fail(`Problema de conexión: ${e.type || e.message || e}`));
      link.on('data', msg => {
        if (!current()) return;
        clearTimeout(timer);
        if (msg?.t === 'state') { live = joined = true; tries = 0; onState(msg); }
        else if (msg?.t === 'ping') link.send({ t: 'pong' });
        else if (msg?.t === 'mark') onMark(msg);
        else if (msg?.t === 'error') { if (msg.fatal) left = true; onError(msg.message); }
      });
      link.on('close', () => { live = false; fail(GIVE_UP); });
    });
  }

  function again() {
    const old = peer;
    peer = conn = null;
    old.destroy?.();
    if (tries >= retries) return onError(GIVE_UP);
    tries++;
    onError(`${LOST}; reintentando…`);
    retry = setTimeout(open, retryMs);
  }

  open();
  const api = {
    act: action => conn?.send({ t: 'action', action }),
    mark: zone => conn?.send({ t: 'mark', zone }),
    suggest: option => conn?.send({ t: 'suggest', option }),
    pick: id => conn?.send({ t: 'pick', id }),
    leave() { left = true; clearTimeout(timer); clearTimeout(retry); conn?.close(); peer?.destroy?.(); },
  };
  globalThis.addEventListener?.('pagehide', () => api.leave());
  return api;
}
