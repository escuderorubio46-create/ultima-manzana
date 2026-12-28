// Transporte entre pestañas del mismo navegador (?local=1), para probar sin internet.
export function localPeerFactory(id) {
  const me = id || `g-${Math.random().toString(36).slice(2)}`;
  const bus = new BroadcastChannel('ultima-manzana');
  const emitter = () => { const h = {}; return { on: (e, f) => { h[e] = f; }, emit: (e, x) => h[e]?.(x) }; };
  const links = new Map();
  const link = other => {
    const conn = emitter();
    conn.send = data => bus.postMessage({ to: other, from: me, kind: 'data', data });
    conn.close = () => { bus.postMessage({ to: other, from: me, kind: 'close' }); links.delete(other); };
    links.set(other, conn);
    return conn;
  };
  const peer = emitter();
  bus.onmessage = ({ data: m }) => {
    if (m.to !== me) return;
    if (m.kind === 'connect') {
      peer.emit('connection', link(m.from));
      bus.postMessage({ to: m.from, from: me, kind: 'accept' });
    } else if (m.kind === 'accept') links.get(m.from)?.emit('open');
    else if (m.kind === 'data') links.get(m.from)?.emit('data', m.data);
    else { links.get(m.from)?.emit('close'); links.delete(m.from); }
  };
  peer.connect = other => { const conn = link(other); bus.postMessage({ to: other, from: me, kind: 'connect' }); return conn; };
  peer.destroy = () => bus.close();
  addEventListener('pagehide', () => [...links.values()].forEach(c => c.close()));
  setTimeout(() => peer.emit('open'));
  return peer;
}
