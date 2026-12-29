import { PREFIX } from './host.js';

export function joinRoom({ peerFactory, code, name, onState, onError, onMark = () => {}, timeoutMs = 15000 }) {
  const peer = peerFactory();
  let conn, left = false;
  const lost = () => { if (!left) onError('Se ha perdido la conexión con el anfitrión. Recarga y vuelve a entrar con el mismo nombre.'); };
  const timer = setTimeout(() => onError('No se consigue la conexión con la sala. Puede que tu red la bloquee: prueba con otra red.'), timeoutMs);
  peer.on('error', e => {
    clearTimeout(timer);
    onError(e.type === 'peer-unavailable' ? 'No existe ninguna sala con ese código.' : `Problema de conexión: ${e.type || e.message || e}`);
  });
  peer.on('open', () => {
    conn = peer.connect(PREFIX + code.trim().toUpperCase(), { reliable: true });
    conn.on('open', () => conn.send({ t: 'join', name }));
    conn.on('error', e => { clearTimeout(timer); onError(`Problema de conexión: ${e.type || e.message || e}`); });
    conn.on('data', msg => {
      clearTimeout(timer);
      if (msg?.t === 'state') onState(msg);
      else if (msg?.t === 'ping') conn.send({ t: 'pong' });
      else if (msg?.t === 'mark') onMark(msg);
      else if (msg?.t === 'error') { if (msg.fatal) left = true; onError(msg.message); }
    });
    conn.on('close', lost);
  });
  const api = {
    act: action => conn?.send({ t: 'action', action }),
    mark: zone => conn?.send({ t: 'mark', zone }),
    suggest: option => conn?.send({ t: 'suggest', option }),
    pick: id => conn?.send({ t: 'pick', id }),
    leave() { left = true; clearTimeout(timer); conn?.close(); peer.destroy?.(); },
  };
  globalThis.addEventListener?.('pagehide', () => api.leave());
  return api;
}
