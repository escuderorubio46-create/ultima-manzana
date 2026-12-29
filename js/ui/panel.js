import { applyAction } from '../engine/game.js';
import { createRng } from '../engine/rng.js';
import { legalTargets } from './targets.js';
import { COLORS } from './board.js';
import { h } from './dom.js';
import { SURVIVORS, SKILLS, SKILL_HELP, MISSIONS, WEAPONS, ITEMS, ZOMBIES, DANGER, THRESHOLDS, SIDE, cardName, maxWounds } from '../engine/content.js';
import { dangerLevel } from '../engine/spawn.js';
import { deciderId } from '../engine/game.js';
import { turnOrder, nextUp, freeOrder } from '../engine/order.js';
import { movingId } from './select.js';
import { label, carOf } from '../engine/survivor.js';
import { icon } from './art.js';
import { guideButton } from './guide.js';
import { muted, toggleMute, volume, setVolume } from './fx.js';
import { textSize, setTextSize, seenTips, seeTip } from './prefs.js';
import { odds, oddsText } from './odds.js';
import { nextTip } from './tips.js';
import { zombieRecap } from './recap.js';
import { placements, toReorganize, swapIn, saveLabel, meleeNeedsAim } from './plan.js';
import { backSlots, hasSkill, companionsOf, exposed } from '../engine/survivor.js';

const def = id => SURVIVORS.find(d => d.id === id);
const DANGER_NAME = { blue: 'AZUL', yellow: 'AMARILLO', orange: 'NARANJA', red: 'ROJO' };

// Se recuerda qué desplegables están abiertos: cada cambio redibuja la interfaz.
const open = { log: false, help: false, recap: false };
const drawer = (key, cls, title, ...body) => h('details', { class: cls, open: open[key], ontoggle: e => { open[key] = e.target.open; } },
  h('summary', {}, title), h('div', { class: 'pop' }, ...body));
const pips = (n, on, cls) => h('span', { class: cls }, Array.from({ length: n }, (_, i) => h('i', { class: i < on ? 'on' : '' })));
const hearts = s => {
  const max = maxWounds(s.id);
  return h('span', { class: 'hearts', title: `${max - s.wounds} de ${max} vidas` }, Array.from({ length: max }, (_, i) => h('span', { class: i < max - s.wounds ? '' : 'lost' }, icon('heart', 18))));
};
const maxActions = s => 3 + s.skills.filter(k => k === 'action').length;

// Cabecera: ronda, objetivo, peligro, turno y ayudas.
export function renderTop(view, ui, { setUi, replay, summary, leave }) {
  const { state, you } = view;
  const current = state.players[state.turn];
  const level = dangerLevel(state);
  const mission = MISSIONS[state.mission];
  const xp = Math.max(...state.survivors.map(s => s.xp)), next = DANGER[DANGER.indexOf(level) + 1];
  const myTurn = current.id === you && !state.pending && !state.result;
  return [
    h('div', { class: 'ronda' }, h('small', {}, 'Ronda'), h('b', {}, String(state.round)), h('small', {}, view.code)),
    h('div', { class: 'vineta' }, h('b', {}, mission.name), h('span', {}, mission.goal),
      mission.count ? pips(mission.count, mission.crates ? state.crates : state.collected, 'meta') : null,
      mission.neutralize ? h('b', {}, `Entradas: ${Object.values(state.board.zones).filter(z => z.spawn).length}`) : null,
      mission.kills ? h('b', {}, `${state.kills}/${mission.kills}`) : null,
      mission.escape && mission.count && (mission.crates ? state.crates : state.collected) >= mission.count ? h('b', { class: 'fase' }, 'Fase 2: ¡todos a la salida!') : null,
      state.side ? h('small', { class: 'secundario' }, `${state.side.done ? '✔' : 'Extra:'} ${SIDE[state.side.key]}`) : null),
    h('div', { class: 'peligro' },
      // El peligro lo marca quien más puntos lleva: se dice quién, para no leerlo como puntos del equipo.
      h('div', { class: 'cuenta', title: 'El peligro lo marca quien más puntos lleva. Cada habilidad depende de los puntos propios.' },
        h('b', {}, String(xp)), h('small', {}, xp ? `de ${def(state.survivors.find(s => s.xp === xp).id).name}` : 'puntos')),
      h('div', { class: 'nivel' },
        h('span', {}, 'Peligro ', h('b', { class: level }, DANGER_NAME[level])),
        // Cuatro tramos iguales: cada uno se llena desde su umbral hasta el siguiente.
        h('div', { class: 'tramos' }, DANGER.map((d, i) => {
          const from = THRESHOLDS[d], to = THRESHOLDS[DANGER[i + 1]] ?? from;
          const full = to > from ? Math.max(0, Math.min(1, (xp - from) / (to - from))) : Number(xp >= from);
          return h('i', { class: d, style: `--lleno:${Math.round(full * 100)}%` });
        })),
        h('small', {}, next ? `${THRESHOLDS[next] - xp} para ${DANGER_NAME[next].toLowerCase()}` : 'Peligro máximo'))),
    h('div', { class: myTurn ? 'placa mine' : 'placa' }, state.result ? (state.result === 'won' ? '¡Victoria!' : 'Derrota') : myTurn ? '¡Te toca!' : `Turno de ${current.name}`),
    h('div', { class: 'utiles' },
      h('button', { class: 'intencion', 'aria-pressed': String(!!ui.intent), title: 'Ver hacia dónde irán los zombis. Clic derecho en una zona para señalarla a todos.', onclick: () => setUi({ intent: !ui.intent }) }, ui.intent ? 'Ocultar rutas' : 'Ver rutas'),
      state.replay?.steps.length ? h('button', { class: 'repetir', title: 'Ver paso a paso lo que hicieron los zombis', onclick: () => replay(0) }, 'Repetir turno') : null,
      h('button', { class: 'mute', title: muted() ? 'Activar sonido' : 'Silenciar', onclick: () => { toggleMute(); setUi({}); } }, muted() ? 'Sin sonido' : 'Sonido'),
      guideButton({ title: 'Armas, objetos y zombis' }),
      state.result ? h('button', { onclick: summary }, 'Resumen') : null,
      h('button', { class: 'salir', title: 'Volver a la pantalla de inicio', onclick: leave }, 'Salir al menú'),
      drawer('help', 'ayuda', 'Ajustes',
        settings(setUi),
        h('div', { class: 'legend' }, [...Object.entries(ZOMBIES).map(([k, z]) => [k, z.name]), ['spawn', 'salen zombis'], ['noise', 'ruido'], ['start', 'inicio'], ['exit', 'salida'],
          ['objective', 'caja objetivo'], ['food', 'comida'], ['generator', 'generador'], ['part', 'pieza'], ['civilian', 'vecino'], ['nest', 'nido'], ['crate', 'caja']].map(([k, text]) => h('span', {}, icon(k, 24), text))),
        h('p', {}, 'Salas oscuras (ojos rojos): pueden salir zombis al abrirlas. Las cajas objetivo y las cajas de armas están en el mapa. La comida sale al Buscar. La caja azul despierta la aparición azul; la verde, la verde, y abre las puertas verdes. En el coche de policía se buscan armas.'))),
  ];
}

// Todas las habilidades del personaje, por nivel de adrenalina, con las que ya tiene.
export function skillTrack(s) {
  const d = def(s.id), owned = k => s.skills.includes(k);
  return [['blue', [d.skill]], ['yellow', ['action']], ['orange', d.orange], ['red', d.red]]
    .map(([level, keys]) => ({ level, points: THRESHOLDS[level], skills: keys.map(k => ({ key: k, name: SKILLS[k], owned: owned(k) })) }));
}
const senda = s => h('ul', { class: 'senda' }, skillTrack(s).map(l => h('li', { class: l.level }, h('b', {}, String(l.points)),
  h('span', {}, l.skills.flatMap((k, i) => [i ? ' o ' : null, h(k.owned ? 'strong' : 'i', { title: SKILL_HELP[k.key] }, k.name)])))));

const SHOWN = { move: 'M', attack: 'A', search: 'B', door: 'P', pass: 'espacio', undo: 'Z' };

function tipBox({ state, you }, setUi) {
  const tip = nextTip(state, you, seenTips());
  return tip && h('div', { class: 'consejo' }, h('span', {}, tip.text),
    h('div', {}, h('button', { onclick: () => { seeTip(tip.key); setUi({}); } }, 'Entendido'),
      h('button', { onclick: () => { seeTip('off'); setUi({}); } }, 'Sin consejos')));
}

const settings = setUi => h('div', { class: 'ajustes' },
  h('label', {}, 'Letra ', h('select', { onchange: e => { setTextSize(e.target.value); setUi({}); } },
    [['1', 'normal'], ['1.12', 'grande'], ['1.25', 'muy grande']].map(([v, t]) => h('option', { value: v, selected: textSize() === v }, t)))),
  h('label', {}, 'Volumen ', h('input', { type: 'range', min: 0, max: 100, step: 10, value: volume(), onchange: e => setVolume(e.target.value) })));

const recap = state => {
  const list = zombieRecap(state.log);
  return list.length ? drawer('recap', 'resumen', 'Último turno zombi', list.map(e => h('p', {}, e.text))) : null;
};

const stats = key => {
  const w = WEAPONS[key];
  if (!w) return h('span', { class: 'stats solo' }, key === 'flashlight' ? 'Busca 2 cartas' : key === 'molotov' ? 'Arrasa una zona' : ITEMS[key].text || 'Provisiones');
  return h('span', { class: 'stats' },
    [['Dados', w.dice], ['Acierta', `${w.acc}+`], ['Daño', w.dmg], ['Alcance', w.max ? `${w.min}-${w.max}` : 'Cuerpo']].map(([k, v]) => h('span', {}, h('small', {}, k), h('b', {}, String(v)))),
    h('span', { class: 'rasgos' }, w.opens ? h('i', { title: 'Abre puertas' }, icon('door', 18), 'abre') : null,
      w.dual ? h('i', { title: 'Dual: dos iguales en las manos atacan juntas' }, '×2 dual') : null,
      w.noisy ? h('em', {}, 'ruidosa') : null,
      w.ammo ? h('i', { title: w.ammo === 'ammo' ? 'Repite con balas de sobra' : 'Repite con cartuchos de sobra' }, icon(w.ammo, 18), w.ammo === 'ammo' ? 'balas' : 'cartuchos') : null,
      w.sniper ? h('i', { title: 'Puntería: eliges blanco y no hieres a compañeros' }, 'puntería') : null,
      w.reload ? h('i', { title: 'Se descarga al disparar' }, 'recarga') : null));
};
const cardTip = key => {
  const w = WEAPONS[key];
  return w ? `${w.name}: ${w.dice} dado(s), ${w.acc}+, daño ${w.dmg}, ${w.max ? `alcance ${w.min}-${w.max}` : 'cuerpo a cuerpo'}${w.opens ? ', abre puertas' : ''}${w.dual ? ', dual' : ''}${w.noisy ? ', ruidosa' : ''}` : `${cardName(key)}${ITEMS[key]?.text ? `: ${ITEMS[key].text}` : ''}`;
};
const carta = (c, size, footer) => h('div', { class: `carta ${size}${c ? '' : ' vacia'}${c?.spent ? ' gastada' : ''}`, title: c ? cardTip(c.key) : 'Hueco libre' },
  c ? [h('b', {}, cardName(c.key)), c.spent ? h('em', {}, 'Descargada') : null, h('div', { class: 'arte' }, icon(c.key, 40)), size === 'mano' ? stats(c.key) : null, footer] : h('span', {}, size === 'mano' ? 'Mano libre' : 'Libre'));
const equipo = (me, footer = () => null) => [
  h('div', { class: 'manos' }, [0, 1].map(i => carta(me.hands[i], 'mano', me.hands[i] && footer(me.hands[i])))),
  h('div', { class: 'mochila' }, Array.from({ length: backSlots(me) }, (_, i) => carta(me.backpack[i], 'bolsa', me.backpack[i] && footer(me.backpack[i])))),
];

// La columna derecha es la ficha del superviviente elegido; se ve también fuera de turno.
export function renderSide(view, ui, handlers) {
  const { state, you } = view;
  const current = state.players[state.turn];
  const me = state.survivors.find(s => s.id === ui.selected);
  const myTurn = current.id === you && !state.pending && !state.result;
  return [
    tipBox(view, handlers.setUi),
    recap(state),
    state.undo === you ? h('button', { class: 'deshacer', 'data-key': 'undo', title: 'Deshacer el último movimiento (tecla Z)', onclick: () => handlers.send({ type: 'undo' }) }, 'Deshacer movimiento') : null,
    state.pending ? decision(view, ui, handlers) : null,
    me ? h('div', { class: 'ficha', style: `--c:${COLORS[me.id]}` },
      h('div', { class: 'retrato' }, icon(me.id, 84),
        h('div', {}, h('h3', {}, def(me.id).name), h('small', {}, `${def(me.id).job} · ${me.xp} puntos · zona ${label(me.zone)}`),
          h('div', {}, hearts(me)),
          )),
      senda(me),
      me.xp < THRESHOLDS.yellow ? h('small', { class: 'falta' }, `Puntos de ${def(me.id).name}: ${me.xp}. A ${THRESHOLDS.yellow - me.xp} de su acción extra.`) : null,
      companionsOf(state, me.id).map(c => h('div', { class: 'acompanante' }, icon(c.id, 36),
        h('span', {}, `${def(c.id).name} te acompaña: ${SKILLS[def(c.id).skill]}`))),
      me.tools ? h('div', { class: 'acompanante' }, icon('tools', 36), h('span', {}, `Herramientas: ${me.tools}. Cada puerta rota gasta una.`)) : null,
      myTurn && !me.done && (freeOrder(state) || nextUp(state)?.id === me.id) ? actions(view, me, ui, handlers)
        : [h('div', { class: 'espera' }, me.escaped ? `${def(me.id).name} está a salvo` : me.done ? `${def(me.id).name} ya ha actuado` : state.result ? 'Partida terminada' : state.pending ? 'Esperando una decisión' : myTurn ? `Ahora le toca a ${def(nextUp(state).id).name}` : `Juega ${current.name}`), ...equipo(me)])
      : h('div', { class: 'ficha espera' }, 'No llevas supervivientes'),
  ];
}

function decision({ state, you }, ui, { send, suggest }) {
  const p = state.pending;
  const who = deciderId(state);
  const name = state.players.find(x => x.id === who).name;
  const title = p.kind === 'reroll' ? `${def(p.ctx.survivorId).name}${p.ctx.held ? ` con ${cardName(p.ctx.held)}` : ''}${p.ctx.zone ? ` a ${label(p.ctx.zone)}` : ''}: [${p.ctx.rolls.join(', ')}], acierta con ${p.ctx.accuracy}+${p.ctx.ranged && !p.ctx.sniper && exposed(state, p.ctx.survivorId, p.ctx.zone).length ? `. Hay compañeros: ${p.ctx.rolls.filter(r => r < p.ctx.accuracy).length} fallo(s) les darían` : ''}`
    : p.kind === 'friendly' ? `¿A quién alcanza el fallo? (quedan ${p.count})`
    : p.kind === 'wounds' ? `¿Quién recibe la herida? (quedan ${p.count})`
    : p.kind === 'split' ? `¿Dónde va el zombi rezagado? (quedan ${p.count})`
      : `Nueva habilidad para ${def(p.ctx.survivorId).name}`;
  const text = o => p.kind === 'reroll' ? (o === 'keep' ? 'Quedarme la tirada' : 'Repetir todos los dados') : p.kind === 'wounds' || p.kind === 'friendly' ? def(o.replace('c:', '')).name + (o.startsWith('c:') ? ' (acompañante: perdéis)' : '') : p.kind === 'split' ? label(o) : SKILLS[o];
  return h('div', { class: 'box' },
    h('h3', {}, title),
    who === you ? h('div', { class: 'row' }, p.options.map(o => h('button', { title: p.kind === 'skill' ? SKILL_HELP[o] : null, onclick: () => send({ type: 'resolve', choice: o }) }, text(o),
      p.kind === 'skill' ? h('small', {}, SKILL_HELP[o]) : null)))
      : [h('div', { class: 'muted' }, `Decide ${name}. Puedes sugerir:`), h('div', { class: 'row' }, p.options.map(o => h('button', { class: 'quiet', onclick: () => suggest(o) }, text(o))))],
    Object.entries(ui.hints || {}).map(([n, o]) => h('div', { class: 'muted' }, `${n} propone: ${text(o)}`)));
}

function actions({ state }, me, ui, { send, setUi }) {
  const zone = state.board.zones[me.zone];
  // Se prueba cada acción sobre una copia: si el motor la rechaza, el botón dice por qué.
  const playing = state.players[state.turn].id === me.ownerId && !state.pending && !state.result;
  const refusal = (type, extra) => {
    if (!playing) return null;
    const r = applyAction(structuredClone({ ...state, log: [] }), me.ownerId, { type, survivorId: me.id, ...extra }, createRng({ seed: 1 }));
    return r.ok || r.error === 'Acción no válida.' ? null : r.error;
  };
  const button = (art, text, tip, why, onclick, cls = 'jug', key = null) => h('button', { class: cls, 'data-key': key, title: (why || tip) + (key ? ` (tecla ${SHOWN[key]})` : ''), disabled: Boolean(why), onclick },
    icon(art, 30), h('span', {}, text), why ? h('small', {}, why) : null);
  const keyOf = type => ({ move: 'move', door: 'door', search: 'search', pass: 'pass', melee: 'attack', ranged: 'attack' }[type] || null);
  const simple = (art, text, type, tip, extra = {}) => button(art, text, tip, refusal(type, extra), () => send({ type, survivorId: me.id, ...extra }), 'jug', keyOf(type));
  const NOWHERE = { barricade: 'Sin puerta que tapiar', taunt: 'Nadie a quien provocar', lifesaver: 'Nadie en apuros', shove: 'Nada que empujar', use: 'Sin zona a tiro', move: 'Sin paso libre', door: 'Sin puerta que abrir', ranged: 'Sin zona a tiro', molotov: 'Sin zona a tiro', drive: 'Sin calle libre' };
  // La causa real por la que no hay dónde apuntar.
  const blocked = (mode, slot) => {
    if (!['ranged', 'molotov'].includes(mode)) return NOWHERE[mode];
    if (mode === 'ranged' && me.hands[slot]?.spent) return 'Descargada: recarga';
    if (state.zombies.some(z => z.zone === me.zone && z.variant === 'toxic')) return 'El coloso tóxico no deja';
    if (!me.actionsLeft && !['freeRanged', 'freeCombat'].some(k => hasSkill(me, k) && !me.used[k])) return 'Sin acciones';
    return NOWHERE[mode];
  };
  const aim = (art, text, mode, tip, slot) => button(art, text, tip,
    playing && !legalTargets(state, me.ownerId, me.id, mode, ['ranged', 'use'].includes(mode) ? { slot } : {}).zones.length ? blocked(mode, slot) : null,
    () => setUi({ mode, slot }), ui.mode === mode && ui.slot === slot ? 'jug on' : 'jug', keyOf(mode));
  const weapons = me.hands.flatMap((c, slot) => {
    const w = WEAPONS[c.key];
    if (!w) return [];
    return [
      w.max === 0 ? simple(c.key, `Golpear: ${w.name}`, 'melee', oddsText(odds(state, me.id, slot)), { slot, targetIds: preferred(state, me.zone, ui.prefer) }) : null,
      w.max > 0 ? aim(c.key, `Disparar: ${w.name}`, 'ranged', `${oddsText(odds(state, me.id, slot))}, alcance ${w.min}-${w.max}`, slot) : null,
    ];
  });
  const prefer = hasSkill(me, 'sniper') || me.hands.some(c => WEAPONS[c.key]?.sniper)
    || (hasSkill(me, 'pointBlank') && state.zombies.some(z => z.zone === me.zone)) || meleeNeedsAim(state, me)
    ? h('label', {}, 'Apuntar primero a ', h('select', { onchange: e => setUi({ prefer: e.target.value }) },
      h('option', { value: '' }, 'automático'),
      Object.entries(ZOMBIES).map(([k, z]) => h('option', { value: k, selected: ui.prefer === k }, z.name))))
    : null;
  return [
    h('div', { class: 'acciones' }, h('b', {}, me.actionsLeft === 1 ? '1 acción' : `${me.actionsLeft} acciones`), pips(maxActions(me), me.actionsLeft, 'pa')),
    me.actionsLeft === 0 ? h('div', { class: 'aviso' }, me.found.length ? 'Decide qué cartas guardas.' : me.freeReorg ? 'Ordena tu equipo gratis o pulsa Terminar.' : 'Sin acciones: usa lo gratis o pulsa Terminar.') : null,
    h('div', { class: 'jugadas' },
      MISSIONS[state.mission].escape && zone.exit ? simple('exit', 'Escapar', 'escape', 'Sales de la partida; misión cumplida antes') : null,
      !carOf(state, me.id) && state.cars.some(c => c.zone === me.zone) ? simple('board', 'Subir al coche', 'board', 'Sin zombis en la zona; caben 4') : null,
      carOf(state, me.id) ? simple('unboard', 'Bajar del coche', 'unboard', 'Siempre se puede') : null,
      carOf(state, me.id)?.riders[0] === me.id ? aim('move', 'Conducir', 'drive', '1 zona sin atacar, o 2 atropellando') : null,
      aim('move', 'Mover', 'move', 'Elige una zona resaltada'),
      aim('door', 'Abrir puerta', 'door', 'Necesitas palanca, hacha o sierra en la mano'),
      simple('search', 'Buscar', 'search', 'En un edificio o coche de policía sin zombis, una vez por turno'),
      weapons,
      me.hands.map((c, slot) => c.key === 'food' ? simple(c.key, 'Comer', 'use', state.mission === 'salida' ? '+2 puntos, 1 acción; deja de contar para la misión' : '+2 puntos, 1 acción', { slot })
        : c.key === 'medkit' ? simple(c.key, 'Usar botiquín', 'use', 'Cura 1 herida al más herido de tu zona, 1 acción', { slot })
        : c.key === 'energy' ? simple(c.key, 'Beber', 'use', '+1 acción, gratis', { slot })
        : c.key === 'bandage' ? simple(c.key, 'Vendarse', 'use', 'Te curas 1 herida, gratis', { slot })
        : c.key === 'smoke' ? simple(c.key, 'Lanzar humo', 'use', 'Este turno salir de entre zombis no cuesta, gratis', { slot })
        : c.key === 'syringe' ? simple(c.key, 'Pincharse', 'use', '+3 puntos, 1 acción', { slot })
        : c.key === 'whistle' ? simple(c.key, 'Tocar el silbato', 'use', 'Mucho ruido en tu zona, 1 acción. No se gasta', { slot })
        : c.key === 'firecracker' ? aim(c.key, 'Lanzar petardo', 'use', 'Hace mucho ruido en tu zona o una vecina, 1 acción', slot)
        : null),
      MISSIONS[state.mission].barricade ? aim('door', 'Tapiar puerta', 'barricade', 'Gasta una herramienta que lleves. Sin zombis, 1 acción') : null,
      MISSIONS[state.mission].neutralize && zone.spawn ? simple('spawn', 'Cerrar entrada', 'neutralize', 'Sin zombis en la zona, 1 acción') : null,
      hasSkill(me, 'shove') ? aim('hit', 'Empujar', 'shove', 'Gratis, una vez por turno: saca a los zombis de tu zona') : null,
      hasSkill(me, 'taunt') ? aim('noise', 'Provocar', 'taunt', 'Gratis, una vez por turno: los zombis de una zona a 1 o 2 vienen hacia ti') : null,
      hasSkill(me, 'lifesaver') ? aim('heart', 'Salvavidas', 'lifesaver', 'Gratis, una vez por turno: saca a los compañeros de una zona vecina con zombis') : null,
      carOf(state, me.id) && carOf(state, me.id).riders[0] !== me.id ? simple('board', 'Ponerse al volante', 'seat', '1 acción') : null,
      me.hands.some(c => c.spent) ? simple('take', 'Recargar', 'reload', 'Recarga las dos manos, 1 acción') : null,
      me.hands.some(c => c.key === 'molotov') ? aim('molotov', 'Lanzar cóctel', 'molotov', 'Arrasa una zona entera') : null,
      zone.objective === 'crate' || (!zone.objective && state.cars.some(c => c.zone === me.zone && c.crate)) ? simple('take', 'Abrir caja de armas', 'objective', 'Da un arma especial')
        : zone.objective ? simple('take', 'Coger objetivo', 'objective', 'Vale 5 puntos') : null,
      simple('noise', 'Hacer ruido', 'noise', 'Atrae a los zombis hacia tu zona'),
      simple('pass', 'Terminar', 'pass', 'Acaba el turno de este superviviente'),
    ),
    ...me.hands.map((c, slot) => WEAPONS[c.key] ? h('div', { class: 'odds' }, `${cardName(c.key)}: ${oddsText(odds(state, me.id, slot))}`) : null),
    prefer,
    ui.mode ? h('div', { class: 'aviso' }, 'Elige una zona resaltada en el mapa.') : null,
    inventory(state, me, ui, send, setUi),
  ];
}

export const preferred = (state, zone, type) => state.zombies.filter(z => z.zone === zone && z.type === type).map(z => z.id);

function inventory(state, me, ui, send, setUi) {
  const mine = [...me.hands, ...me.backpack, ...me.found];
  const friends = list => list.map(c => ({ id: `c:${c.id}`, key: c.id, name: `${def(c.id).name} (acompañante)` }));
  const choices = ui.choices[me.id] ||= {};
  const plan = placements(me, choices);
  const next = toReorganize(me, choices);
  const now = placements(me, {});
  const changed = mine.some(c => plan[c.id] !== now[c.id]) || me.found.length > 0;
  // Con las manos llenas, equipar pide decir por cuál se cambia.
  const inHands = mine.filter(c => plan[c.id] === 'hands');
  const place = c => {
    const at = plan[c.id], full = at !== 'hands' && inHands.length >= 2;
    const options = [
      ...(full ? inHands.map(o => [`swap:${o.id}`, `Equipar por ${cardName(o.key)}`]) : [['hands', at === 'hands' ? 'En la mano' : 'Equipar']]),
      ['backpack', at === 'backpack' ? 'En la mochila' : 'A la mochila'], ['drop', 'Tirar']];
    return h('select', { 'aria-label': `Dónde va ${cardName(c.key)}`, onchange: e => {
      const v = e.target.value;
      ui.choices[me.id] = v.startsWith('swap:') ? swapIn(me, choices, c.id, v.slice(5)) : { ...choices, [c.id]: v };
      setUi({});
    } }, options.map(([v, text]) => h('option', { value: v, selected: at === v }, text)));
  };
  const save = next && saveLabel(me, choices);
  const partners = state.survivors.filter(x => x !== me && !x.escaped && x.zone === me.zone);
  const partner = partners.find(x => x.id === ui.partner) || partners[0];
  const tools = p => Array.from({ length: p.tools || 0 }, (_, i) => ({ id: `t:${i + 1}`, key: 'tools', name: 'Herramientas' }));
  const theirs = partner ? [...partner.hands, ...partner.backpack, ...friends(companionsOf(state, partner.id)), ...tools(partner)] : [];
  const ours = [...me.hands, ...me.backpack, ...friends(companionsOf(state, me.id)), ...tools(me)];
  const tick = (list, c) => h('label', { class: 'row card' }, h('input', { type: 'checkbox', checked: ui[list].includes(c.id),
    onchange: e => setUi({ [list]: e.target.checked ? [...ui[list], c.id] : ui[list].filter(x => x !== c.id) }) }), icon(c.key, 22), c.name || cardName(c.key));
  const give = ui.give.filter(id => ours.some(c => c.id === id));
  const take = ui.take.filter(id => theirs.some(c => c.id === id));
  return h('div', {},
    me.found.length ? h('div', { class: 'halladas' }, me.found.map(c => carta(c, 'mano', place(c)))) : null,
    me.found.length ? h('div', { class: 'muted' }, 'Sin hueco: decide qué guardas antes de hacer otra cosa.') : null,
    // El botón va encima de las cartas para que se vea sin bajar.
    changed ? h('button', { class: 'confirmar', disabled: !save, onclick: () => { ui.choices[me.id] = {}; send({ type: 'reorganize', survivorId: me.id, ...next }); } },
      save || (next ? 'Sin acciones para cambiar el equipo' : `No cabe: 2 en manos y ${backSlots(me)} en mochila`)) : null,
    equipo(me, place),
    partner ? h('details', { open: ui.trading, ontoggle: e => { ui.trading = e.target.open; } }, h('summary', {}, icon('trade', 26), 'Intercambiar (1 acción)'),
      h('select', { onchange: e => setUi({ partner: e.target.value, give: [], take: [] }) },
        partners.map(x => h('option', { value: x.id, selected: x.id === partner.id }, def(x.id).name))),
      h('div', { class: 'muted' }, 'Doy'), ours.map(c => tick('give', c)),
      h('div', { class: 'muted' }, 'Recibo'), theirs.map(c => tick('take', c)),
      h('button', { disabled: !give.length && !take.length, onclick: () => { ui.give = []; ui.take = []; send({ type: 'trade', survivorId: me.id, otherId: partner.id, give, take }); } }, 'Intercambiar'),
    ) : null,
  );
}

// Tira del equipo: una ficha de cartón por superviviente.
export function renderCards(view, ui, { setUi, reassign }) {
  const { state, you } = view;
  // La lista va en el orden en que actúan; quien está en ello se despliega con sus armas.
  const order = turnOrder(state);
  const moving = movingId(state, ui.selected);
  return [...order, ...state.survivors.filter(s => !order.includes(s))].map((s, i) => {
    const d = def(s.id);
    const owner = state.players.find(p => p.id === s.ownerId);
    const away = view.players.find(p => p.id === s.ownerId)?.connected === false;
    const cls = ['tok', s.ownerId === you && 'mine', ui.selected === s.id && 'sel', state.activeSurvivor === s.id && 'activa', s.done && 'hecho', moving === s.id && 'ahora'].filter(Boolean).join(' ');
    return h('div', { class: cls, 'data-turno': i + 1, style: `--c:${COLORS[s.id]}`, title: `${d.name}, ${d.job}: ${s.skills.map(k => SKILLS[k]).join(', ')}`,
      onclick: s.ownerId === you || moving === s.id ? () => setUi({ selected: s.id, mode: null }) : null },
      icon(s.id, 52),
      h('div', {}, h('b', {}, d.name), h('div', { class: 'quien' }, h('small', {}, away ? `${owner.name} (caído)` : owner.name), h('em', { class: `pts ${['red', 'orange', 'yellow'].find(k => s.xp >= THRESHOLDS[k]) || 'blue'}`, title: 'Puntos de este personaje' }, `${s.xp} pts`)), h('div', { class: 'vida' }, hearts(s), !s.done && state.phase === 'players' && !state.result
          ? h('span', { class: 'quedan', title: `${s.actionsLeft} acciones por gastar` }, Array.from({ length: s.actionsLeft }, () => h('i', {}))) : null),
        companionsOf(state, s.id).length ? h('small', {}, `Con ${companionsOf(state, s.id).map(c => def(c.id).name).join(' y ')}`) : null,
        h('div', { class: 'gear' }, [...s.hands, ...s.backpack].map((c, i) => h('span', { class: i < s.hands.length ? 'slot hand' : 'slot', title: cardName(c.key) }, icon(c.key, 18))))),
      moving === s.id ? h('div', { class: 'armas' }, s.hands.map(c => {
        const w = WEAPONS[c.key];
        return h('div', { class: c.spent ? 'arma gastada' : 'arma', title: cardTip(c.key) }, icon(c.key, 40), h('b', {}, cardName(c.key)),
          h('small', {}, w ? `${w.dice} dado(s) · ${w.acc}+ · daño ${w.dmg}` : ITEMS[c.key]?.text || ''));
      })) : null,
      h('i', { class: 'turno-n', title: 'Orden de juego' }, String(i + 1)),
      s.done ? h('span', { class: 'sello' }, s.escaped ? 'A salvo' : 'Hecho') : null,
      you === 'p1' ? h('select', { title: 'Pasar a otro jugador', onclick: e => e.stopPropagation(), onchange: e => e.target.value && reassign(s.id, e.target.value) },
        h('option', { value: '' }, '⇄'), view.players.filter(p => p.connected && p.id !== s.ownerId).map(p => h('option', { value: p.id }, p.name))) : null,
    );
  });
}

export function renderLog(state, onDownload) {
  const last = state.log.at(-1);
  const box = drawer('log', 'diario', `Diario: ${last ? `${last.who}: ${last.text}` : 'sin novedades'}`,
    h('button', { onclick: onDownload }, 'Descargar registro'),
    state.log.slice(-150).reverse().map(e => h('p', {}, h('span', {}, `R${e.round} `), h('b', {}, `${e.who}: `), e.text)));
  return box;
}
