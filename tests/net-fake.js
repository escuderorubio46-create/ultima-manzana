// Red de mentira para las pruebas.
export function network() {
  const peers = new Map();
  const emitter = () => { const h = {}; return { on: (e, f) => { h[e] = f; }, emit: (e, x) => h[e]?.(x) }; };
  return id => {
    const peer = emitter();
    peer.connect = to => {
      const a = emitter(), b = emitter();
      const link = (from, dest) => {
        from.send = d => dest.emit('data', structuredClone(d));
        from.close = () => { from.emit('close'); dest.emit('close'); };
      };
      link(a, b); link(b, a);
      queueMicrotask(() => { peers.get(to).emit('connection', b); a.emit('open'); });
      return a;
    };
    peer.destroy = () => peers.delete(id);
    if (id) peers.set(id, peer);
    queueMicrotask(() => peer.emit('open'));
    return peer;
  };
}
export const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
export const tick = () => new Promise(r => setTimeout(r, 0));
