// La guía: un libro con las armas, los objetos y los zombis. Las cifras salen del motor, así no se quedan viejas.
import { h } from './dom.js';
import { icon } from './art.js';
import { WEAPONS, ITEMS, STARTING, EQUIPMENT, EXTRA_EQUIPMENT, EPIC, ZOMBIES, ABOMINATIONS, cardName } from '../engine/content.js';

export const STAT_HELP = [
  { name: 'Dados', text: 'Cuántos dados tiras en cada ataque.' },
  { name: 'Acierta', text: 'Lo que tiene que sacar un dado para acertar. 4+ es un 4, un 5 o un 6.' },
  { name: 'Daño', text: 'Fuerza de cada acierto. Un zombi solo cae si el daño llega a su resistencia: varios aciertos flojos no se suman.' },
  { name: 'Alcance', text: '«Cuerpo» es solo tu zona. 0-1 llega a tu zona y a la de al lado; 1-3 no sirve en tu propia zona.' },
  { name: 'Abre puertas', text: 'Permite abrir puertas. Las armas ruidosas hacen ruido al abrirlas.' },
  { name: 'Dual', text: 'Con dos iguales, una en cada mano, atacan las dos con una sola acción.' },
  { name: 'Ruidosa', text: 'Atacar con ella deja ruido y atrae a los zombis.' },
  { name: 'Balas y cartuchos', text: 'Las Balas de sobra o los Cartuchos de sobra dejan repetir la tirada del arma que usa esa munición. La munición no se gasta.' },
  { name: 'Recarga', text: 'Se descarga al disparar y hay que recargarla.' },
  { name: 'Puntería', text: 'Eliges el blanco y los fallos no hieren a compañeros.' },
];

export function weaponGroups() {
  const list = keys => keys.map(key => ({ key, ...WEAPONS[key], copies: EQUIPMENT[key] || EXTRA_EQUIPMENT[key] || 0 }));
  const start = [...new Set(STARTING)];
  return [
    { title: 'Equipo inicial', weapons: list(start) },
    { title: 'Se encuentran al buscar', weapons: list(Object.keys(EQUIPMENT).filter(k => WEAPONS[k] && !start.includes(k))) },
    { title: 'Extra (se pueden quitar en la sala)', weapons: list(Object.keys(EXTRA_EQUIPMENT).filter(k => WEAPONS[k])) },
    { title: 'Cajas de armas', weapons: list(EPIC) },
  ];
}

const ITEM_TEXT = {
  flashlight: 'Llevándola, al buscar robas 2 cartas en vez de 1.',
  molotov: 'Desde la mano se lanza a tu zona o a una vecina a la vista. Hace ruido y elimina todo lo que haya allí, colosos y supervivientes incluidos.',
  food: 'Comerla da 2 puntos. En la misión Salida hay que reunir 3.',
  aaahh: 'No es un objeto: al robarlo aparece un zombi en tu zona.',
  medkit: 'Extra. En la mano, 1 acción: cura 1 herida al más herido de tu zona, incluido tú.',
  energy: 'Extra. En la mano, gratis: 1 acción más este turno.',
  firecracker: 'Extra. En la mano, 1 acción: hace mucho ruido en tu zona o en una vecina a la vista, para atraer a los zombis que no vean a nadie.',
  boots: 'Extra. Llevándolas (mano o mochila), salir de una zona con zombis no cuesta acciones de más.',
  smoke: 'Extra. En la mano, gratis: durante este turno sales de entre zombis sin coste. Se gasta.',
  binoculars: 'Extra. Llevándolos, tus armas a distancia llegan una zona más lejos.',
  bandage: 'Extra. En la mano, gratis: te curas 1 herida. Solo a ti.',
  oil: 'Extra. Llevándolo, las puertas que abres no hacen ruido.',
  lockpick: 'Extra. Llevándola, abres una puerta sin arma ni ruido. Se gasta.',
  vest: 'Extra. Llevándolo (mano o mochila), para la primera herida y se tira.',
  syringe: 'Extra. En la mano, 1 acción: ganas 3 puntos.',
  whistle: 'Extra. En la mano, 1 acción: ruido en tu zona para atraer a los zombis. No se gasta.',
  ammo: 'Deja repetir la tirada de un arma de balas.',
  shells: 'Deja repetir la tirada de un arma de cartuchos.',
};

export const itemEntries = () => Object.keys(ITEMS).map(key => ({ key, name: ITEMS[key].name, text: ITEM_TEXT[key] }));

const ZOMBIE_TEXT = {
  walker: 'El zombi corriente. Lento y muy numeroso.',
  brute: 'Aguanta golpes flojos: necesita un arma de daño 2.',
  runner: 'Actúa dos veces cada turno de los zombis.',
};

export function zombieEntries() {
  const normal = ['walker', 'brute', 'runner'].map(key => ({ key, ...ZOMBIES[key], text: ZOMBIE_TEXT[key], actions: key === 'runner' ? 2 : 1 }));
  const colossi = Object.entries(ABOMINATIONS).map(([key, a]) => ({ key, ...a, xp: ZOMBIES.colossus.xp, actions: 1 }));
  return [...normal, ...colossi];
}

const figure = (label, value) => h('span', {}, h('small', {}, label), h('b', {}, String(value)));
const trait = (on, text) => (on ? h('i', {}, text) : null);
const entry = (art, name, ...body) => h('article', { class: 'ficha-guia' }, h('div', { class: 'dibujo' }, icon(art, 64)), h('div', {}, h('h4', {}, name), ...body));

const weaponEntry = w => entry(w.key, w.name,
  h('div', { class: 'cifras' }, figure('Dados', w.dice), figure('Acierta', `${w.acc}+`), figure('Daño', w.dmg), figure('Alcance', w.max ? `${w.min}-${w.max}` : 'Cuerpo')),
  h('div', { class: 'marcas' }, trait(w.opens, 'abre puertas'), trait(w.dual, 'dual'), trait(w.noisy, 'ruidosa'),
    trait(w.ammo, w.ammo === 'ammo' ? 'balas' : 'cartuchos'), trait(w.reload, 'recarga'), trait(w.sniper, 'puntería'),
    trait(w.copies, `${w.copies} en el mazo`)));

const PAGES = {
  leer: ['Cómo leer una carta', () => [h('dl', {}, STAT_HELP.flatMap(s => [h('dt', {}, s.name), h('dd', {}, s.text)]))]],
  armas: ['Armas', () => weaponGroups().flatMap(g => [h('h3', {}, g.title), h('div', { class: 'fichas-guia' }, g.weapons.map(weaponEntry))])],
  objetos: ['Objetos', () => [h('div', { class: 'fichas-guia' }, itemEntries().map(i => entry(i.key, cardName(i.key), h('p', {}, i.text))))]],
  zombis: ['Zombis', () => [
    h('p', {}, 'Al disparar sin puntería, los aciertos caen en este orden: coloso aullador, gordos y colosos, caminantes y corredores.'),
    h('div', { class: 'fichas-guia' }, zombieEntries().map(z => entry(z.key, z.name[0].toUpperCase() + z.name.slice(1),
      h('div', { class: 'cifras' }, figure('Resiste', z.hp), figure('Acciones', z.actions), figure('Puntos', z.xp)),
      h('p', {}, z.text))))]],
};

export function openGuide(start = 'leer') {
  if (document.querySelector('dialog.libro')) return;
  const page = h('div', { class: 'pagina' });
  const tabs = Object.entries(PAGES).map(([key, [title]]) => h('button', { onclick: () => show(key) }, title));
  function show(key) {
    Object.keys(PAGES).forEach((k, i) => tabs[i].setAttribute('aria-selected', k === key));
    page.replaceChildren(...PAGES[key][1]());
    page.scrollTop = 0;
  }
  const book = h('dialog', { class: 'libro', 'aria-label': 'Guía', onclose: () => book.remove(), onclick: e => { if (e.target === book) book.close(); } },
    h('div', { class: 'tapa' },
      h('header', {}, h('h2', {}, 'Guía'), h('nav', {}, tabs), h('button', { class: 'cerrar', onclick: () => book.close() }, 'Cerrar')),
      h('small', { class: 'creditos' }, 'Efectos de sonido generados con ElevenLabs (elevenlabs.io).'),
      page));
  show(start);
  document.body.appendChild(book);
  book.showModal();
}

export const guideButton = (props = {}) => h('button', { ...props, type: 'button', onclick: () => openGuide() }, 'Guía');
