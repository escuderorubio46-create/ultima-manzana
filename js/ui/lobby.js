import { h } from './dom.js';
import { icon } from './art.js';
import { guideButton } from './guide.js';
import { inviteLink } from './recap.js';
import { DIFFICULTY, MISSIONS, SURVIVORS, TEAM_SIZE, SKILLS, SKILL_HELP, ABOMINATIONS, maxWounds } from '../engine/content.js';
import { ROLES, roleOf, teamRoles } from './roles.js';

export function renderEntry(root, { create, join, resume }) {
  const name = h('input', { placeholder: 'Tu nombre', maxlength: 20, value: localStorage.getItem('um-name') || '' });
  const code = h('input', { placeholder: 'Código de sala', maxlength: 5, value: new URLSearchParams(location.search).get('sala') || '' });
  const saved = localStorage.getItem('um-last');
  const withName = fn => () => { if (!name.value.trim()) return name.focus(); localStorage.setItem('um-name', name.value.trim()); fn(name.value.trim()); };
  root.replaceChildren(h('div', { class: 'lobby' },
    h('h1', {}, 'Última Manzana'),
    h('div', { class: 'who' }, ['vera', 'bruno', 'nadia', 'teo', 'lola', 'iker'].map(k => icon(k, 78))),
    h('p', { class: 'muted' }, 'Cooperativo de zombis para 1 a 6 jugadores.'),
    name,
    h('button', { onclick: withName(create) }, 'Crear sala'),
    code,
    h('button', { class: 'quiet', onclick: withName(n => code.value.trim() ? join(n, code.value.trim().toUpperCase()) : code.focus()) }, 'Unirse'),
    saved ? h('button', { class: 'quiet', onclick: () => resume(saved) }, `Retomar mi partida (${saved})`) : null,
    guideButton({ class: 'quiet' }),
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
  const summary = h('div', { class: 'papeles' });
  const picks = SURVIVORS.map(s => {
    const role = ROLES[roleOf(s.id)];
    const later = list => list.map(k => SKILLS[k]).join(' o ');
    return h('button', { class: 'pick', style: `--rol:${role.color}`, title: `Al subir de nivel: +1 acción; después ${later(s.orange)}; por último ${later(s.red)}.`, onclick: () => {
      chosen.team = chosen.team.includes(s.id) ? chosen.team.filter(id => id !== s.id) : [...chosen.team, s.id].slice(-TEAM_SIZE);
      refresh();
    } },
    h('span', { class: 'cara' }, icon(s.id, 62), h('b', {}, s.name), h('small', {}, s.job)),
    h('span', { class: 'sabe' },
      h('span', { class: 'rol' }, icon(role.icon, 22), role.name),
      h('b', {}, SKILLS[s.skill]),
      h('small', {}, SKILL_HELP[s.skill]),
      h('small', { class: 'vidas', title: `Aguanta ${maxWounds(s.id)} heridas` }, Array.from({ length: maxWounds(s.id) }, () => icon('heart', 13)))));
  });
  function refresh() {
    SURVIVORS.forEach((s, i) => {
      const on = chosen.team.includes(s.id);
      picks[i].classList.toggle('on', on);
      picks[i].setAttribute('aria-pressed', on);
    });
    summary.replaceChildren(...teamRoles(chosen.team).map(r => h('span', { class: r.count ? '' : 'falta', style: `--rol:${r.color}` }, icon(r.icon, 22), `${r.name} ${r.count}`)));
    teamTitle.textContent = `Equipo: ${chosen.team.length} de ${TEAM_SIZE}`;
    startButton.disabled = chosen.team.length !== TEAM_SIZE;
    startButton.textContent = chosen.team.length !== TEAM_SIZE ? 'Elige seis supervivientes' : 'Empezar';
  }
  refresh();
  const room = [
    h('h2', {}, 'Sala'),
    h('div', { class: 'code' }, view.code),
    h('p', { class: 'muted' }, 'Pasa este código a tus amigos o envíales el enlace.'),
    h('button', { class: 'quiet invitar', onclick: async e => {
      const link = inviteLink(location.href, view.code), button = e.currentTarget;
      try { await navigator.clipboard.writeText(link); button.textContent = 'Enlace copiado'; }
      catch { button.textContent = link; }
    } }, 'Copiar enlace de invitación'),
    h('ul', {}, view.players.map(p => h('li', {}, p.name + (p.id === view.you ? ' (tú)' : '')))),
    guideButton({ class: 'quiet' }),
  ];
  root.replaceChildren(host
    ? h('div', { class: 'lobby wide' },
      h('div', { class: 'opciones-sala' }, room, difficulty, mission, h('label', { class: 'campana' }, campaign, ' Campaña de 3 misiones'), goal, cards, colossi, mode('dark', ' Más difícil: en zonas oscuras se dispara solo con 6'), mode('ultrared', ' Ultrarrojo: habilidades más allá del rojo'), mode('fest', ' Festival de colosos: pueden salir varios')),
      h('div', { class: 'eleccion' }, teamTitle, summary, h('div', { class: 'team' }, picks), startButton))
    : h('div', { class: 'lobby' }, room, h('p', {}, 'Esperando a que el anfitrión empiece…')));
}
