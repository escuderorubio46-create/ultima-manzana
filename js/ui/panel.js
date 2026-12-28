import { h } from './dom.js';
import { SURVIVORS, SKILLS, MISSIONS, WEAPONS, ZOMBIES, cardName } from '../engine/content.js';
import { dangerLevel } from '../engine/spawn.js';
import { deciderId } from '../engine/game.js';
import { label, carOf } from '../engine/survivor.js';
import { icon } from './art.js';
import { placements, toReorganize, meleeNeedsAim } from './plan.js';

const def = id => SURVIVORS.find(d => d.id === id);
const DANGER_NAME = { blue: 'AZUL', yellow: 'AMARILLO', orange: 'NARANJA', red: 'ROJO' };

// ui = { selected, mode, slot, prefer }
export function renderSide(view, ui, handlers) {
  const { state, you } = view;
  const current = state.players[state.turn];
  const level = dangerLevel(state);
  const mine = state.survivors.filter(s => s.ownerId === you);
  const me = state.survivors.find(s => s.id === ui.selected);
  const myTurn = current.id === you && !state.pending && !state.result;

  return [
    h('div', { class: 'box' },
      h('div', {}, `Sala ${view.code} · Ronda ${state.round} · ${MISSIONS[state.mission].name}`),
      h('div', { class: 'muted' }, MISSIONS[state.mission].goal + (MISSIONS[state.mission].count ? ` (${state.collected}/${MISSIONS[state.mission].count})` : '')),
      h('h3', { class: `danger-${level}` }, `Peligro: ${DANGER_NAME[level]}`),
      h('h3', {}, state.result ? (state.result === 'won' ? '🏁 ¡Victoria!' : '💀 Derrota') : myTurn ? 'Te toca' : `Turno de ${current.name}`),
    ),
    state.pending ? decision(view, handlers) : null,
    myTurn && me ? actions(view, me, ui, handlers) : null,
    h('details', { class: 'box' }, h('summary', {}, 'Leyenda de dibujos'), h('div', { class: 'legend' },
      [...Object.entries(ZOMBIES).map(([k, z]) => [k, z.name]), ['spawn', 'salen zombis'], ['noise', 'ruido'], ['start', 'inicio'], ['exit', 'salida'],
        ['food', 'raciones'], ['generator', 'generador'], ['crate', 'caja']].map(([k, text]) => h('span', {}, icon(k, 24), text)),
      h('p', {}, 'Azul y verde: al coger el objetivo de ese color se activa su zona de aparición. El verde abre además la puerta verde. Coches: la policía guarda armas y el deportivo (★) un arma especial.'))),
    h('div', { class: 'muted' }, mine.length ? `Llevas a ${mine.map(s => def(s.id).name).join(' y ')}` : 'No llevas supervivientes'),
  ];
}

function decision({ state, you }, { send }) {
  const p = state.pending;
  const who = deciderId(state);
  const name = state.players.find(x => x.id === who).name;
  const title = p.kind === 'wounds' ? `¿Quién recibe la herida? (quedan ${p.count})`
    : p.kind === 'split' ? `¿Dónde va el zombi rezagado? (quedan ${p.count})`
      : `Nueva habilidad para ${def(p.ctx.survivorId).name}`;
  const text = o => p.kind === 'wounds' ? def(o).name : p.kind === 'split' ? label(o) : SKILLS[o];
  return h('div', { class: 'box' }, h('h3', {}, title),
    who === you ? h('div', { class: 'row' }, p.options.map(o => h('button', { onclick: () => send({ type: 'resolve', choice: o }) }, text(o))))
      : h('div', { class: 'muted' }, `Decide ${name}.`));
}

function actions({ state }, me, ui, { send, setUi }) {
  if (me.done) return h('div', { class: 'box muted' }, `${def(me.id).name} ya ha actuado.`);
  const zone = state.board.zones[me.zone];
  const simple = (art, text, type, tip, extra = {}) => h('button', { class: 'act', title: tip, onclick: () => send({ type, survivorId: me.id, ...extra }) }, icon(art, 30), h('span', {}, text));
  const aim = (art, text, mode, tip, slot) => h('button', { class: ui.mode === mode && ui.slot === slot ? 'act on' : 'act', title: tip, onclick: () => setUi({ mode, slot }) }, icon(art, 30), h('span', {}, text));
  const weapons = me.hands.flatMap((c, slot) => {
    const w = WEAPONS[c.key];
    if (!w) return [];
    return [
      w.max === 0 ? simple(c.key, `Golpear: ${w.name}`, 'melee', `Cuerpo a cuerpo: ${w.dice} dado(s), aciertas con ${w.acc}+`, { slot, targetIds: preferred(state, me.zone, ui.prefer) }) : null,
      w.max > 0 ? aim(c.key, `Disparar: ${w.name}`, 'ranged', `${w.dice} dado(s), aciertas con ${w.acc}+, alcance ${w.min}-${w.max}`, slot) : null,
    ];
  });
  const prefer = me.skills.includes('sniper') || meleeNeedsAim(state, me)
    ? h('label', {}, 'Apuntar primero a ', h('select', { onchange: e => setUi({ prefer: e.target.value }) },
      h('option', { value: '' }, 'automático'),
      Object.entries(ZOMBIES).map(([k, z]) => h('option', { value: k, selected: ui.prefer === k }, z.name))))
    : null;
  return h('div', { class: 'box' },
    h('h3', {}, `${def(me.id).name}: ${me.actionsLeft} acciones`),
    h('div', { class: 'row' },
      !carOf(state, me.id) && state.cars.some(c => c.zone === me.zone) ? simple('move', 'Subir al coche', 'board', 'Sin zombis en la zona; caben 4') : null,
      carOf(state, me.id) ? simple('exit', 'Bajar del coche', 'unboard', 'Siempre se puede') : null,
      carOf(state, me.id)?.riders[0] === me.id ? aim('move', 'Conducir', 'drive', '1 zona sin atacar, o 2 atropellando') : null,
      state.cars.some(c => c.zone === me.zone && c.crate) ? simple('crate', 'Arma del deportivo', 'objective', 'Arma especial') : null,
      aim('move', 'Mover', 'move', 'Elige una zona resaltada'),
      aim('door', 'Abrir puerta', 'door', 'Necesitas palanca, hacha o sierra en la mano'),
      simple('search', 'Buscar', 'search', 'En un edificio o coche de policía sin zombis, una vez por turno'),
      weapons,
      me.hands.some(c => c.key === 'molotov') ? aim('molotov', 'Lanzar cóctel', 'molotov', 'Arrasa una zona entera') : null,
      zone.objective ? simple('take', 'Coger objetivo', 'objective', 'Vale 5 puntos') : null,
      simple('noise', 'Hacer ruido', 'noise', 'Atrae a los zombis hacia tu zona'),
      simple('pass', 'Terminar', 'pass', 'Acaba el turno de este superviviente'),
    ),
    prefer,
    h('div', { class: 'muted' }, ui.mode ? 'Elige una zona resaltada en el mapa.' : ''),
    inventory(state, me, ui, send, setUi),
  );
}

export const preferred = (state, zone, type) => state.zombies.filter(z => z.zone === zone && z.type === type).map(z => z.id);

function inventory(state, me, ui, send, setUi) {
  const mine = [...me.hands, ...me.backpack, ...me.found];
  const choices = ui.choices[me.id] ||= {};
  const plan = placements(me, choices);
  const next = toReorganize(me, choices);
  const changed = mine.some(c => choices[c.id]) || me.found.length > 0;
  const place = c => h('div', { class: 'row card' }, icon(c.key, 26), h('span', {}, cardName(c.key) + (me.found.includes(c) ? ' (encontrada)' : '')),
    h('select', { onchange: e => { choices[c.id] = e.target.value; setUi({}); } },
      [['hands', 'En las manos'], ['backpack', 'En la mochila'], ['drop', 'Tirar']].map(([v, text]) => h('option', { value: v, selected: plan[c.id] === v }, text))));
  const partners = state.survivors.filter(x => x !== me && x.zone === me.zone);
  const partner = partners.find(x => x.id === ui.partner) || partners[0];
  const theirs = partner ? [...partner.hands, ...partner.backpack] : [];
  const tick = (list, c) => h('label', { class: 'row card' }, h('input', { type: 'checkbox', checked: ui[list].includes(c.id),
    onchange: e => setUi({ [list]: e.target.checked ? [...ui[list], c.id] : ui[list].filter(x => x !== c.id) }) }), icon(c.key, 22), cardName(c.key));
  const give = ui.give.filter(id => [...me.hands, ...me.backpack].some(c => c.id === id));
  const take = ui.take.filter(id => theirs.some(c => c.id === id));
  return h('div', {},
    mine.map(place),
    me.found.length ? h('div', { class: 'muted' }, 'Sin hueco: decide qué guardas antes de hacer otra cosa.') : null,
    changed ? h('button', { disabled: !next, onclick: () => { ui.choices[me.id] = {}; send({ type: 'reorganize', survivorId: me.id, ...next }); } },
      next ? 'Guardar equipo' : 'No cabe: 2 en manos y 3 en mochila') : null,
    partner ? h('details', { open: ui.trading, ontoggle: e => { ui.trading = e.target.open; } }, h('summary', {}, 'Intercambiar (1 acción)'),
      h('select', { onchange: e => setUi({ partner: e.target.value, give: [], take: [] }) },
        partners.map(x => h('option', { value: x.id, selected: x.id === partner.id }, def(x.id).name))),
      h('div', { class: 'muted' }, 'Doy'), [...me.hands, ...me.backpack].map(c => tick('give', c)),
      h('div', { class: 'muted' }, 'Recibo'), theirs.map(c => tick('take', c)),
      h('button', { disabled: !give.length && !take.length, onclick: () => { ui.give = []; ui.take = []; send({ type: 'trade', survivorId: me.id, otherId: partner.id, give, take }); } }, 'Intercambiar'),
    ) : null,
  );
}

export function renderCards(view, ui, { setUi, reassign }) {
  const { state, you } = view;
  return state.survivors.map(s => {
    const d = def(s.id);
    const owner = state.players.find(p => p.id === s.ownerId);
    const away = view.players.find(p => p.id === s.ownerId)?.connected === false;
    return h('div', { class: `survivor${s.ownerId === you ? ' mine' : ''}${ui.selected === s.id ? ' active' : ''}`,
      onclick: s.ownerId === you ? () => setUi({ selected: s.id, mode: null }) : null },
      h('div', { class: 'who' }, icon(s.id, 34), h('b', {}, `${d.name}, ${d.job}`)),
      h('div', { class: 'muted' }, `${owner.name}${away ? ' (desconectado)' : ''}${s.done ? ' · ha actuado' : ''}`),
      h('div', {}, Array.from({ length: 3 }, (_, i) => h('span', { class: i < 3 - s.wounds ? '' : 'lost' }, icon('heart', 14))), ` · ${s.xp} puntos · ${label(s.zone)}`),
      h('div', {}, s.skills.map(k => SKILLS[k]).join(', ')),
      h('div', { class: 'gear' },
        [...s.hands, ...s.backpack].map((c, i) => h('span', { class: i < s.hands.length ? 'slot hand' : 'slot', title: cardName(c.key) + (i < s.hands.length ? ' (en mano)' : ' (mochila)') }, icon(c.key, 26))),
        s.hands.length + s.backpack.length ? null : h('span', { class: 'muted' }, 'sin equipo')),
      you === 'p1' ? h('select', { onclick: e => e.stopPropagation(), onchange: e => e.target.value && reassign(s.id, e.target.value) },
        h('option', { value: '' }, 'Pasar a…'), view.players.filter(p => p.connected && p.id !== s.ownerId).map(p => h('option', { value: p.id }, p.name))) : null,
    );
  });
}

export function renderLog(state, onDownload) {
  const box = h('div', { class: 'box log' },
    h('button', { onclick: onDownload }, 'Descargar registro'),
    state.log.slice(-150).map(e => h('p', {}, h('span', { class: 'muted' }, `R${e.round} `), h('b', {}, `${e.who}: `), e.text)));
  queueMicrotask(() => { box.scrollTop = box.scrollHeight; });
  return box;
}
