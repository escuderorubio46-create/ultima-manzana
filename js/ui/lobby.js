import { h } from './dom.js';
import { icon } from './art.js';
import { DIFFICULTY, MISSIONS } from '../engine/content.js';

export function renderEntry(root, { create, join, resume }) {
  const name = h('input', { placeholder: 'Tu nombre', maxlength: 20, value: localStorage.getItem('um-name') || '' });
  const code = h('input', { placeholder: 'Código de sala', maxlength: 5 });
  const saved = localStorage.getItem('um-last');
  const withName = fn => () => { if (!name.value.trim()) return name.focus(); localStorage.setItem('um-name', name.value.trim()); fn(name.value.trim()); };
  root.replaceChildren(h('div', { class: 'lobby' },
    h('h1', {}, 'Última Manzana'),
    h('div', { class: 'who' }, ['vera', 'bruno', 'nadia', 'teo', 'lola', 'iker', 'walker', 'brute'].map(k => icon(k, 40))),
    h('p', { class: 'muted' }, 'Cooperativo de zombis para 4 a 6 jugadores.'),
    name,
    h('button', { onclick: withName(create) }, 'Crear sala'),
    code,
    h('button', { onclick: withName(n => code.value.trim() ? join(n, code.value.trim().toUpperCase()) : code.focus()) }, 'Unirse'),
    saved ? h('button', { onclick: () => resume(saved) }, `Retomar mi partida (${saved})`) : null,
  ));
}

const chosen = { difficulty: 'easy', mission: 'salida' };

export function renderLobby(root, view, { start }) {
  const host = view.you === 'p1';
  const difficulty = h('select', { onchange: e => { chosen.difficulty = e.target.value; } },
    Object.entries(DIFFICULTY).map(([k, d]) => h('option', { value: k, selected: chosen.difficulty === k }, d.name)));
  const mission = h('select', { onchange: e => { chosen.mission = e.target.value; } },
    Object.entries(MISSIONS).map(([k, m]) => h('option', { value: k, selected: chosen.mission === k }, `${m.name}: ${m.goal}`)));
  root.replaceChildren(h('div', { class: 'lobby' },
    h('h2', {}, 'Sala'),
    h('div', { class: 'code' }, view.code),
    h('p', { class: 'muted' }, 'Pasa este código a tus amigos.'),
    h('ul', {}, view.players.map(p => h('li', {}, p.name + (p.id === view.you ? ' (tú)' : '')))),
    host ? [difficulty, mission, h('button', { disabled: view.players.length < 4, onclick: () => start({ difficulty: difficulty.value, mission: mission.value }) },
      view.players.length < 4 ? `Faltan ${4 - view.players.length} jugadores` : 'Empezar')]
      : h('p', {}, 'Esperando a que el anfitrión empiece…'),
  ));
}
