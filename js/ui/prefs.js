// Gustos de cada navegador: tamaño de letra y consejos ya leídos.
const read = key => globalThis.localStorage?.getItem(key);
const write = (key, v) => { try { localStorage.setItem(key, v); } catch { /* sin sitio */ } };

export const textSize = () => read('um-letra') || '1';
export const applyTextSize = () => document.documentElement.style.setProperty('--letra', textSize());
export const setTextSize = v => { write('um-letra', v); applyTextSize(); };
export const seenTips = () => (read('um-tips') || '').split(',').filter(Boolean);
export const seeTip = key => write('um-tips', [...seenTips(), key].join(','));
