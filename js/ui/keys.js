// Atajos de teclado: qué acción pide cada tecla.
export const KEYS = { m: 'move', a: 'attack', b: 'search', p: 'door', z: 'undo', ' ': 'pass', Escape: 'cancel' };
export function keyAction(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return null;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target?.tagName)) return null;
  // Sobre un botón, el espacio ya lo pulsa.
  if (e.key === ' ' && e.target?.tagName === 'BUTTON') return null;
  return KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key] || null;
}
