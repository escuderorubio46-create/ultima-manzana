// box.seed guarda el estado del generador, así la partida es serializable.
export function createRng(box) {
  const next = () => {
    box.seed = (box.seed + 0x6D2B79F5) >>> 0;
    let t = box.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    d6: () => 1 + Math.floor(next() * 6),
    shuffle(a) {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
  };
}
