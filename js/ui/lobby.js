import { h } from './dom.js';
import { icon } from './art.js';
import { guideButton } from './guide.js';
import { inviteLink } from './recap.js';
import { DIFFICULTY, MISSIONS, SURVIVORS, TEAM_SIZE, SKILLS, SKILL_HELP, ABOMINATIONS, maxWounds } from '../engine/content.js';
import { ROLES, roleOf, teamRoles } from './roles.js';
import { canPick } from '../engine/picks.js';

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

const chosen = { difficulty: 'easy', mission: 'salida', campaign: false, cards: 'all', ultrared: false, fest: false, dark: false, extras: true, colossi: Object.keys(ABOMINATIONS) };

export function renderLobby(root, view, { start, pick, fill, leave }) {
  const host = view.you === 'p1';
  const team = Object.keys(view.picks);
  const nameOf = id => view.players.find(p => p.id === id)?.name || '';
  const difficulty = h('select', { onchange: e => { chosen.difficulty = e.target.value; } },
    Object.entries(DIFFICULTY).map(([k, d]) => h('option', { value: k, selected: chosen.difficulty === k }, d.name)));
  const goal = h('p', { class: 'muted' }, MISSIONS[chosen.mission].goal);
  const mission = h('select', { onchange: e => { chosen.mission = e.target.value; goal.textContent = MISSIONS[chosen.mission].goal; } },
    Object.entries(MISSIONS).map(([k, m]) => h('option', { value: k, selected: chosen.mission === k }, m.name)));
  const startButton = h('button', { onclick: () => start({ difficulty: difficulty.value, mission: mission.value, campaign: chosen.campaign,
    options: { cards: chosen.cards, ultrared: chosen.ultrared, fest: chosen.fest, dark: chosen.dark, extras: chosen.extras, colossi: [...chosen.colossi] } }) });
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
  const all = view.players.map(p => p.id);
  const picks = SURVIVORS.map(s => {
    const role = ROLES[roleOf(s.id)];
    const later = list => list.map(k => SKILLS[k]).join(' o ');
    const owner = view.picks[s.id], mine = owner === view.you;
    // El de otro no se puede tocar; uno libre, solo si te queda cupo.
    const blocked = owner ? !mine : !canPick(view.picks, all, view.you);
    return h('button', { class: `pick${owner ? ' on' : ''}${mine ? ' mio' : ''}`, style: `--rol:${role.color}`, disabled: blocked, 'aria-pressed': String(mine),
      title: `Al subir de nivel: +1 acción; después ${later(s.orange)}; por último ${later(s.red)}.`, onclick: () => pick(s.id) },
    h('span', { class: 'cara' }, icon(s.id, 62), h('b', {}, s.name), h('small', {}, s.job), owner ? h('em', {}, mine ? 'Tuyo' : nameOf(owner)) : null),
    h('span', { class: 'sabe' },
      h('span', { class: 'rol' }, icon(role.icon, 22), role.name),
      h('b', {}, SKILLS[s.skill]),
      h('small', {}, SKILL_HELP[s.skill]),
      h('small', { class: 'vidas', title: `Aguanta ${maxWounds(s.id)} heridas` }, Array.from({ length: maxWounds(s.id) }, () => icon('heart', 13)))));
  });
  teamTitle.textContent = `Equipo: ${team.length} de ${TEAM_SIZE}`;
  summary.replaceChildren(...teamRoles(team).map(r => h('span', { class: r.count ? '' : 'falta', style: `--rol:${r.color}` }, icon(r.icon, 22), `${r.name} ${r.count}`)));
  const complete = team.length === TEAM_SIZE;
  startButton.disabled = !complete;
  startButton.textContent = complete ? 'Empezar' : 'Faltan personajes por elegir';
  const yours = team.filter(id => view.picks[id] === view.you).length;
  const help = h('p', { class: 'muted' }, complete ? `Llevas ${yours}. Para cambiar, suelta uno pulsándolo.`
    : canPick(view.picks, all, view.you) ? `Elige tus personajes: llevas ${yours}.` : `Llevas ${yours}. Faltan los de tus compañeros.`);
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
    h('button', { class: 'quiet', onclick: leave }, 'Salir al menú principal'),
  ];
  const choosing = h('div', { class: 'eleccion' }, teamTitle, help, summary, h('div', { class: 'team' }, picks),
    host ? [complete ? null : h('button', { class: 'quiet', onclick: () => fill() }, 'Repartir al azar lo que falta'), startButton]
      : h('p', {}, 'Esperando a que el anfitrión empiece…'));
  root.replaceChildren(h('div', { class: 'lobby wide' },
    h('div', { class: 'opciones-sala' }, room, host ? [difficulty, mission, h('label', { class: 'campana' }, campaign, ' Campaña de 3 misiones'), goal, cards, colossi, mode('extras', ' Objetos y armas extra'), mode('dark', ' Más difícil: en zonas oscuras se dispara solo con 6'), mode('ultrared', ' Ultrarrojo: habilidades más allá del rojo'), mode('fest', ' Festival de colosos: pueden salir varios')] : null),
    choosing));
}
