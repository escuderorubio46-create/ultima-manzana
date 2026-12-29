import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith } from './helpers.js';
import { renderSide } from '../js/ui/panel.js';

// DOM mínimo: lo justo para construir el panel sin navegador.
const node = () => ({ children: [], attrs: {}, append(...c) { this.children.push(...c); }, appendChild(c) { this.children.push(c); return c; },
  prepend(c) { this.children.unshift(c); }, setAttribute(k, v) { this.attrs[k] = v; } });
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { createElement: node, createElementNS: node };
const text = n => typeof n === 'string' ? n : (n.textContent || '') + n.children.filter(Boolean).map(text).join(' ');
const render = state => renderSide({ state, you: 'p1', code: 'ABCDE' }, { selected: 'vera', choices: {}, give: [], take: [] }, { send() {}, setUi() {} }).filter(Boolean).map(text).join(' ');

test('el panel se pinta con una decisión pendiente', () => {
  const s = stateWith({ map: '....' });
  s.pending = { kind: 'wounds', options: ['vera', 'bruno'], count: 1, ctx: {} };
  assert.match(render(s), /Quién recibe la herida/);
});
test('sin acciones, el panel avisa junto a las acciones', () => {
  const s = stateWith({ map: '....' });
  s.survivors[0].actionsLeft = 0;
  assert.match(render(s), /Sin acciones/);
});
