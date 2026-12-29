import { h } from './dom.js';
import { icon } from './art.js';
import { inviteLink } from './recap.js';
import { DIFFICULTY, MISSIONS, SURVIVORS, TEAM_SIZE, SKILLS, ABOMINATIONS } from '../engine/content.js';

export function renderEntry(root, { create, join, resume }) {
  const name = h('input', { placeholder: 'Tu nombre', maxlength: 20, value: localStorage.getItem('um-name') || '' });
  const code = h('input', { placeholder: 'Código de sala', maxlength: 5, value: new URLSearchParams(location.search).get('sala') || '' });
  const saved = localStorage.getItem('um-last');
  const withName = fn => () => { if (!name.value.trim()) return name.focus(); localStorage.setItem('um-name', name.value.trim()); fn(name.value.trim()); };
  root.replaceChildren(h('div', { class: 'lobby' },
    h('h1', {}, 'Última Manzana'),
    h('div', { class: 'who' }, ['vera', 'bruno', 'nadia', 'teo', 'lola', 'iker'].map(k => icon(k, 78))),
    h('p', { class: 'muted' }, 'Cooperativo de zombis para 4 a 6 jugadores.'),
    name,
    h('button', { onclick: withName(create) }, 'Crear sala'),
    code,
    h('button', { class: 'quiet', onclick: withName(n => code.value.trim() ? join(n, code.value.trim().toUpperCase()) : code.focus()) }, 'Unirse'),
    saved ? h('button', { class: 'quiet', onclick: () => resume(saved) }, `Retomar mi partida (${saved})`) : null,
  ));
}

const chosen = { difficulty: 'easy', mission: 'salida', team: SURVIVORS.slice(0, TEAM_SIZE).map(s => s.id), campaign: false, cards: 'all', ultrared: false, fest: false, dark: false, colossi: Object.keys(ABOMINATIONS) };

export function renderLobby(root, view, { start }) {
  const host = view.you === 'p1';
  const difficulty = h('select', { onchange: e => { chosen.difficulty = e.target.value; } },
    Object.entries(DIFFICULTY).map(([k, d]) => h('option', { value: k, selected: chosen.difficulty === k }, d.name)));
  const goal = h('p', { class: 'muted' }, MISSIONS[chosen.mission].goal);
  const mission = h('select', { onchange: e => { chosen.mission = e.target.value; goal.textContent = MISSIONS[chosen.mission].goal; } },
    Object.entries(MISSIONS).map(([k, m]) => h('option', { value: k, selected: chosen.mission === k }, m.name)));
  const startButton = h('button', { onclick: () => start({ difficulty: difficulty.value, mission: mission.value, team: [...chosen.team], campaign: chosen.campaign,
    options: { cards: chosen.cards, ultrared: chosen.ultrared, fest: chosen.fest, dark: chosen.dark, colossi: [...chosen.colossi] } }) });
  const cards = h('select', { 'aria-label': 'Cartas de zombis', onchange: e => { chosen.cards = e.target.value; } },
    [['all', 'Cartas de zombis: todas'], ['soft', 'Cartas de zombis: suaves'], ['hard', 'Cartas de zombis: duras']].map(([k, t]) => h('option', { value: k, selected: chosen.cards === k }, t)));
  const mode = (key, text) => h('label', { class: 'campana' }, h('input', { type: 'checkbox', checked: chosen[key], onchange: e => { chosen[key] = e.target.checked; } }), text);
  const campaign = h('input', { type: 'checkbox', checked: chosen.campaign, onchange: e => { chosen.campaign = e.target.checked; mission.disabled = chosen.campaign; goal.textContent = chosen.campaign ? 'Tres misiones encadenadas, cada una más difícil. Conserváis el arma principal en la mochila.' : MISSIONS[chosen.mission].goal; } });
  mission.disabled = chosen.campaign;
  // Al menos un coloso tiene que quedar marcado.
  const colossi = h('div', { class: 'campana' }, 'Colosos:', Object.entries(ABOMINATIONS).map(([k, a]) => h('label', { title: a.text },
    h('input', { type: 'checkbox', checked: chosen.colossi.includes(k), onchange: e => {
      chosen.colossi = e.target.checked ? [...chosen.colossi, k] : chosen.colossi.filter(x => x !== k);
      if (!chosen.colossi.length) { chosen.colossi = [k]; e.target.checked = true; }
    } }), ` ${a.name.replace('coloso', '').trim() || 'normal'}`)));
  const teamTitle = h('h3', {});
  const picks = SURVIVORS.map(s => h('button', { class: 'pick', title: `${s.name}, ${s.job}: ${SKILLS[s.skill]}`, onclick: () => {
    chosen.team = chosen.team.includes(s.id) ? chosen.team.filter(id => id !== s.id) : [...chosen.team, s.id].slice(-TEAM_SIZE);
    refresh();
  } }, icon(s.id, 64), h('span', {}, s.name)));
  function refresh() {
    SURVIVORS.forEach((s, i) => picks[i].classList.toggle('on', chosen.team.includes(s.id)));
    teamTitle.textContent = `Equipo: ${chosen.team.length} de ${TEAM_SIZE}`;
    const missing = 4 - view.players.length;
    startButton.disabled = missing > 0 || chosen.team.length !== TEAM_SIZE;
    startButton.textContent = missing > 0 ? `Faltan ${missing} jugadores` : chosen.team.length !== TEAM_SIZE ? 'Elige seis supervivientes' : 'Empezar';
  }
  refresh();
  root.replaceChildren(h('div', { class: host ? 'lobby wide' : 'lobby' },
    h('h2', {}, 'Sala'),
    h('div', { class: 'code' }, view.code),
    h('p', { class: 'muted' }, 'Pasa este código a tus amigos o envíales el enlace.'),
    h('button', { class: 'quiet invitar', onclick: async e => {
      const link = inviteLink(location.href, view.code), button = e.currentTarget;
      try { await navigator.clipboard.writeText(link); button.textContent = 'Enlace copiado'; }
      catch { button.textContent = link; }
    } }, 'Copiar enlace de invitación'),
    h('ul', {}, view.players.map(p => h('li', {}, p.name + (p.id === view.you ? ' (tú)' : '')))),
    host ? [difficulty, mission, h('label', { class: 'campana' }, campaign, ' Campaña de 3 misiones'), goal, cards, colossi, mode('dark', ' Más difícil: en zonas oscuras se dispara solo con 6'), mode('ultrared', ' Ultrarrojo: habilidades más allá del rojo'), mode('fest', ' Festival de colosos: pueden salir varios'), teamTitle, h('div', { class: 'team' }, picks), startButton]
      : h('p', {}, 'Esperando a que el anfitrión empiece…'),
  ));
}
