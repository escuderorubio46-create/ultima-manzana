export const SURVIVORS = [
  { id: 'vera', name: 'Vera', job: 'cartera', skill: 'freeMove', orange: ['freeMelee', 'stride'], red: ['diceRanged', 'tough', 'hitRun'] },
  { id: 'bruno', name: 'Bruno', job: 'chatarrero', skill: 'freeSearch', orange: ['damageMelee', 'shove'], red: ['reaper', 'superStrength', 'scavenger'] },
  { id: 'nadia', name: 'Nadia', job: 'acróbata', skill: 'slip', orange: ['jump', 'hitRun'], red: ['freeCombat', 'swordmaster', 'tough'] },
  { id: 'teo', name: 'Teo', job: 'repartidor', skill: 'sprint', orange: ['freeRanged', 'gunslinger'], red: ['diceMelee', 'range', 'ambidextrous'] },
  { id: 'lola', name: 'Lola', job: 'cocinera', skill: 'matched', orange: ['diceMelee', 'holdNose'], red: ['ambidextrous', 'medic', 'hoard'] },
  { id: 'iker', name: 'Iker', job: 'cazador', skill: 'sniper', orange: ['range', 'pointBlank'], red: ['steadyHand', 'diceRanged', 'sixDie'] },
  { id: 'sara', name: 'Sara', job: 'enfermera', skill: 'medic', orange: ['lifesaver', 'tough'], red: ['freeCombat', 'regen', 'lowProfile'] },
  { id: 'omar', name: 'Omar', job: 'taxista', skill: 'range', orange: ['freeMove', 'fullAuto'], red: ['charge', 'lucky', 'homeDefender'] },
  { id: 'pilar', name: 'Pilar', job: 'cerrajera', skill: 'lucky', orange: ['breakIn', 'searchAgain'], red: ['shove', 'jump', 'dualExpert'] },
  { id: 'hugo', name: 'Hugo', job: 'bombero', skill: 'damageMelee', orange: ['charge', 'taunt'], red: ['reaper', 'barbarian', 'superStrength'] },
  // Niños: aguantan 2 heridas y se escabullen una vez por turno.
  { id: 'gael', name: 'Gael', job: 'niño', kid: true, skill: 'lucky', orange: ['freeMove', 'lowProfile'], red: ['scavenger', 'plusRanged', 'hoard'] },
  { id: 'luna', name: 'Luna', job: 'niña', kid: true, skill: 'sprint', orange: ['searchAgain', 'jump'], red: ['freeReload', 'plusMelee', 'lucky'] },
];
export const maxWounds = id => (SURVIVORS.find(s => s.id === id).kid ? 2 : 3);
export const TEAM_SIZE = 6;

export const SKILLS = {
  freeMove: '1 movimiento gratis', freeSearch: '1 búsqueda gratis', slip: 'Escabullirse', sprint: 'Carrera',
  matched: 'Parejas', sniper: 'Puntería', action: '+1 acción', diceMelee: '+1 dado cuerpo a cuerpo',
  diceRanged: '+1 dado a distancia', range: '+1 alcance', damageMelee: '+1 daño cuerpo a cuerpo',
  lucky: 'Afortunado', tough: 'Duro',
  freeCombat: '1 combate gratis', freeMelee: '1 golpe gratis', freeRanged: '1 disparo gratis', plusMelee: '+1 al resultado cuerpo a cuerpo',
  plusRanged: '+1 al resultado a distancia', reaper: 'Segador cuerpo a cuerpo', regen: 'Regeneración', searchAgain: 'Búsqueda múltiple', ambidextrous: 'Ambidiestro', medic: 'Médico', shove: 'Empujón',
  jump: 'Salto', charge: 'Carga', stride: 'Zancada',
  scavenger: 'Rastreador (busca en la calle)', hoard: 'Acumulador (+2 en mochila)', superStrength: 'Súper fuerza', swordmaster: 'Maestro de armas',
  gunslinger: 'Pistolero', barbarian: 'Bárbaro', fullAuto: 'Ráfaga', pointBlank: 'A quemarropa', steadyHand: 'Pulso firme', lowProfile: 'Perfil bajo',
  freeReload: 'Recarga gratis', homeDefender: 'Defensor del hogar', breakIn: 'Allanar', holdNose: 'Taparse la nariz', hitRun: 'Golpe y fuga',
  dualExpert: 'Experto dual', sixDie: 'Con un 6, +1 dado', taunt: 'Provocar', lifesaver: 'Salvavidas',
};

export const SKILL_HELP = {
  freeMove: 'Un movimiento sin gastar acción, una vez por turno.', freeSearch: 'Una búsqueda sin gastar acción, una vez por turno.',
  slip: 'Salir de una zona con zombis no cuesta acciones extra.', sprint: 'Una vez por turno, 2 o 3 zonas con una acción.',
  matched: 'Al encontrar un arma dual te llevas también la pareja.', sniper: 'Eliges blanco a distancia y no hieres a compañeros.',
  action: 'Una acción más cada turno.', diceMelee: 'Un dado más cuerpo a cuerpo.', diceRanged: 'Un dado más a distancia.',
  range: 'Un punto más de alcance.', damageMelee: 'Un punto más de daño cuerpo a cuerpo.', lucky: 'Puedes repetir los dados una vez más.',
  tough: 'Ignoras la primera herida de cada ataque.', freeCombat: 'Un combate gratis por turno.', freeMelee: 'Un golpe gratis por turno.',
  freeRanged: 'Un disparo gratis por turno.', plusMelee: 'Sumas 1 a cada dado cuerpo a cuerpo.', plusRanged: 'Sumas 1 a cada dado a distancia.',
  reaper: 'Cada golpe mata otro zombi igual.', regen: 'Recuperas toda la vida al final de la ronda.', searchAgain: 'Puedes buscar varias veces por turno.',
  ambidextrous: 'Dos armas iguales cuentan como duales.', medic: 'Al final de la ronda curas 1 herida a todos los de tu zona.',
  shove: 'Gratis: empujas a los zombis de tu zona a una vecina.', jump: 'Una vez por turno, 2 zonas saltando los zombis intermedios.',
  charge: 'Gratis: hasta 2 zonas si acabas donde hay zombis.', stride: 'Cada movimiento puede ser de 2 zonas.',
  scavenger: 'Puedes buscar también en la calle.', hoard: 'Caben 5 cartas en la mochila.', superStrength: 'Tus armas cuerpo a cuerpo hacen daño 3.',
  swordmaster: 'Dos armas cuerpo a cuerpo iguales cuentan como duales.', gunslinger: 'Dos armas a distancia iguales cuentan como duales.',
  barbarian: 'Cuerpo a cuerpo tiras tantos dados como zombis, si son más que los del arma.', fullAuto: 'A distancia tiras tantos dados como zombis, si son más que los del arma.',
  pointBlank: 'Disparas en tu propia zona eligiendo blanco, sin herir a nadie.', steadyHand: 'Tus fallos no hieren a compañeros.',
  lowProfile: 'No te alcanzan los disparos de los compañeros.', freeReload: 'Tus armas nunca quedan descargadas.',
  homeDefender: 'Dentro de los edificios ves y disparas en línea recta.', breakIn: 'Abres puertas sin herramienta ni ruido, una gratis por turno.',
  holdNose: 'Robas una carta cuando cae el último zombi de tu zona.', hitRun: 'Tras matar, un paso gratis inmediato.',
  dualExpert: 'Un combate gratis por turno con armas duales.', sixDie: 'Cada 6 da un dado más.',
  taunt: 'Gratis: atraes un paso a los zombis de una zona a 1 o 2 de distancia.', lifesaver: 'Gratis: sacas a los compañeros de una zona vecina con zombis.',
};

// El reglamento no trae la lista de características: las cifras son nuestras, con las proporciones del original.
const w = (name, dice, acc, dmg, min, max, noisy, opens, dual = false, extra = {}) => ({ name, dice, acc, dmg, min, max, noisy, opens, dual, noisyDoor: noisy, ...extra });
export const WEAPONS = {
  bat: w('Bate', 1, 3, 1, 0, 0, false, false),
  crowbar: w('Palanca', 1, 4, 1, 0, 0, false, true),
  axe: w('Hacha', 1, 4, 2, 0, 0, false, true, false, { noisyDoor: true }),
  katana: w('Katana', 2, 4, 1, 0, 0, false, false),
  knives: w('Kukri', 2, 4, 1, 0, 0, false, false, true),
  machete: w('Machete', 1, 4, 2, 0, 0, false, false, true),
  chainsaw: w('Motosierra', 5, 5, 2, 0, 0, true, true),
  pistol: w('Pistola', 1, 4, 1, 0, 1, true, false, true, { ammo: 'ammo' }),
  smg: w('Subfusil', 3, 5, 1, 0, 1, true, false, true, { ammo: 'ammo' }),
  rifle: w('Rifle de precisión', 1, 3, 2, 1, 3, true, false, false, { ammo: 'ammo', sniper: true }),
  shotgun: w('Escopeta', 2, 4, 2, 0, 1, true, false, false, { ammo: 'shells' }),
  sawedoff: w('Recortada', 2, 3, 1, 0, 1, true, false, true, { ammo: 'shells', reload: true }),
  // Armas extra, fuera del mazo original.
  shovel: w('Pala', 2, 5, 2, 0, 0, false, false),
  revolver: w('Revólver', 1, 4, 2, 0, 1, true, false, false, { ammo: 'ammo' }),
  nailgun: w('Clavadora', 3, 5, 1, 0, 1, false, false),
  crossbow: w('Ballesta', 1, 3, 2, 1, 2, false, false, false, { reload: true }),
  spear: w('Lanza', 2, 4, 2, 0, 0, false, false, false, { reload: false }),
  hammer: w('Martillo', 2, 4, 1, 0, 0, false, true, false, { noisyDoor: true }),
  flaregun: w('Pistola de bengalas', 1, 4, 3, 1, 2, true, false, false, { reload: true }),
  // Armas de las cajas.
  mazo: w('Mazo de obra', 3, 4, 3, 0, 0, true, true),
  cutter: w('Cortadora radial', 5, 4, 3, 0, 0, true, true),
  golden: w('Katana dorada', 4, 3, 2, 0, 0, false, false),
  militar: w('Rifle militar', 1, 3, 3, 1, 3, true, false, false, { ammo: 'ammo', sniper: true }),
  heavy: w('Ametralladora pesada', 5, 4, 1, 0, 2, true, false, false, { ammo: 'ammo' }),
  twins: w('Pistolas gemelas', 4, 3, 1, 0, 1, true, false, false, { ammo: 'ammo' }),
  auto: w('Escopeta automática', 3, 4, 2, 0, 1, true, false, false, { ammo: 'shells' }),
  cannon: w('Recortada doble', 4, 3, 2, 0, 1, true, false, false, { ammo: 'shells', reload: true }),
  harpoon: w('Lanzaarpones', 2, 3, 3, 0, 2, false, false),
};

export const ITEMS = {
  flashlight: { name: 'Linterna', text: 'Robas 2 cartas al buscar' }, molotov: { name: 'Cóctel incendiario', text: 'Elimina todo lo que haya en la zona' },
  food: { name: 'Comida', text: 'Comerla: +2 puntos' }, aaahh: { name: '¡Aaahh!' },
  medkit: { name: 'Botiquín', text: 'Cura 1 herida' }, energy: { name: 'Bebida energética', text: '+1 acción' },
  firecracker: { name: 'Petardo', text: 'Ruido a distancia' },
  vest: { name: 'Chaleco', text: 'Para una herida' }, syringe: { name: 'Jeringuilla', text: '+3 puntos' },
  whistle: { name: 'Silbato', text: 'Ruido en tu zona' },
  boots: { name: 'Zapatillas', text: 'Salir entre zombis es gratis' }, smoke: { name: 'Bote de humo', text: 'Huida gratis este turno' },
  binoculars: { name: 'Prismáticos', text: '+1 alcance' }, bandage: { name: 'Vendas', text: 'Cúrate 1 herida' },
  oil: { name: 'Aceite', text: 'Puertas sin ruido' }, lockpick: { name: 'Ganzúa', text: 'Abre 1 puerta' },
  ammo: { name: 'Balas de sobra', text: 'Repite la tirada con armas de balas' },
  shells: { name: 'Cartuchos de sobra', text: 'Repite la tirada con armas de cartuchos' },
};
export const cardName = key => (WEAPONS[key] || ITEMS[key]).name;

export const STARTING = ['bat', 'crowbar', 'axe', 'pistol', 'pistol', 'pistol'];
export const EQUIPMENT = { aaahh: 4, food: 6, chainsaw: 2, crowbar: 1, axe: 1, flashlight: 2, katana: 2, knives: 2,
  machete: 4, molotov: 4, pistol: 1, ammo: 3, shells: 3, sawedoff: 4, shotgun: 2, rifle: 2, smg: 2 };
// Cartas que se suman al mazo con la opción «Objetos y armas extra». La comida de más evita que Salida se alargue.
export const EXTRA_EQUIPMENT = { food: 2, shovel: 2, revolver: 2, nailgun: 2, crossbow: 1, medkit: 3, energy: 3, firecracker: 3,
  molotov: 2, spear: 2, hammer: 2, flaregun: 1, vest: 2, syringe: 2, whistle: 1,
  boots: 2, smoke: 2, binoculars: 1, bandage: 3, oil: 1, lockpick: 2 };
export const EPIC = ['mazo', 'cutter', 'golden', 'militar', 'heavy', 'twins', 'auto', 'cannon', 'harpoon'];
export const EPIC_DECK = [...EPIC, 'aaahh', 'aaahh'];

export const ZOMBIES = {
  walker: { name: 'caminante', hp: 1, xp: 1, reserve: 40, priority: 2 },
  brute: { name: 'gordo', hp: 2, xp: 1, reserve: 16, priority: 1 },
  runner: { name: 'corredor', hp: 1, xp: 1, reserve: 16, priority: 3 },
  colossus: { name: 'coloso', hp: 3, xp: 5, reserve: 1, priority: 1 },
};

// Las cuatro variantes del coloso, con los efectos de las abominaciones de la 2ª edición. Solo hay uno en mesa.
export const ABOMINATIONS = {
  mole: { name: 'coloso', hp: 3, text: 'Daño 3 para derribarlo.' },
  armored: { name: 'coloso blindado', hp: 3, text: 'Un cóctel en su zona solo lo mata a él.' },
  howler: { name: 'coloso aullador', hp: 3, text: 'Es el primero en la prioridad de blancos.' },
  toxic: { name: 'coloso tóxico', hp: 3, text: 'En su zona no se puede combatir.' },
};
export const hpOf = z => (z.variant ? ABOMINATIONS[z.variant] : ZOMBIES[z.type]).hp;
export const zombieName = z => (z.variant ? ABOMINATIONS[z.variant] : ZOMBIES[z.type]).name;

export const DANGER = ['blue', 'yellow', 'orange', 'red'];
export const THRESHOLDS = { blue: 0, yellow: 7, orange: 19, red: 43 };

// 40 cartas de aparición. n = cantidad por nivel.
const n = (blue, yellow, orange, red) => ({ blue, yellow, orange, red });
const spawn = (kind, type, counts) => ({ kind, type, n: counts });
const base = {
  walker: [n(1, 2, 4, 6), n(2, 3, 5, 7), n(1, 3, 5, 6), n(3, 4, 6, 7)],
  brute: [n(1, 1, 2, 3), n(1, 2, 3, 4), n(0, 1, 2, 3), n(1, 2, 2, 4)],
  runner: [n(1, 1, 2, 3), n(1, 2, 3, 4), n(0, 1, 2, 3), n(1, 2, 2, 4)],
};
export const SPAWN_DECK = [
  ...['walker', 'brute', 'runner'].flatMap(t => Array.from({ length: 8 }, (_, i) => spawn('spawn', t, base[t][i % 4]))),
  ...Array.from({ length: 6 }, (_, i) => spawn('rush', i < 4 ? 'walker' : 'brute', i < 4 ? n(1, 2, 3, 4) : n(1, 1, 2, 3))),
  ...Array.from({ length: 3 }, () => spawn('none', 'walker', n(0, 0, 0, 0))),
  ...Array.from({ length: 3 }, () => spawn('colossus', 'colossus', n(1, 1, 1, 1))),
  ...['walker', 'brute', 'runner', 'walker'].map(t => spawn('extra', t, n(0, 0, 0, 0))),
].map((c, i) => ({ id: i, ...c }));

// Mazo recortado: la mitad suave o la dura de cada clase, siempre con las activaciones extra.
export function spawnIds(cards = 'all') {
  const total = c => Object.values(c.n).reduce((a, b) => a + b);
  return ['spawn', 'rush', 'none', 'colossus', 'extra'].flatMap(kind => {
    const list = SPAWN_DECK.filter(c => c.kind === kind).sort((a, b) => total(a) - total(b));
    if (kind === 'extra' || cards === 'all') return list.map(c => c.id);
    const half = Math.ceil(list.length / 2);
    // Las cartas vacías solo se quedan en el mazo suave.
    if (kind === 'none') return cards === 'soft' ? list.map(c => c.id) : [];
    return (cards === 'soft' ? list.slice(0, half) : list.slice(-half)).map(c => c.id);
  });
}

export const MISSIONS = {
  salida: { name: 'Salida', goal: 'Buscad hasta reunir 3 cartas de comida y llevad a todos a la salida sin zombis en ella.', objective: 'food', count: 3, escape: true, cards: true },
  apagon: { name: 'Apagón', goal: 'Activad los 3 generadores.', objective: 'generator', count: 3 },
  antena: { name: 'Antena', goal: 'Recoged las 4 cajas con piezas para pedir ayuda por radio.', objective: 'part', count: 4 },
  rescate: { name: 'Rescate', goal: 'Encontrad a los 2 vecinos atrapados y llevad a todos a la salida sin zombis en ella.', objective: 'civilian', count: 2, escape: true },
  nidos: { name: 'Nidos', goal: 'Quemad los 3 nidos. No se puede con zombis delante.', objective: 'nest', count: 3, clear: true },
  purga: { name: 'Purga', goal: 'Abatid 30 zombis.', objective: null, count: 0, kills: 30 },
  evacuacion: { name: 'Evacuación', goal: 'Activad 2 generadores y después llevad a todos a la salida.', objective: 'generator', count: 2, escape: true },
  fumigacion: { name: 'Fumigación', goal: 'Quemad 2 nidos sin zombis delante y después llevad a todos a la salida.', objective: 'nest', count: 2, clear: true, escape: true },
  limpieza: { name: 'Limpieza', goal: 'Cerrad todas las entradas de zombis: 1 acción en la zona, sin zombis en ella.', objective: null, count: 0, neutralize: true },
  arsenal: { name: 'Arsenal', goal: 'Abrid 4 cajas de armas y llevad a todos a la salida.', objective: null, count: 4, crates: 4, escape: true },
  leyenda: { name: 'Leyenda', goal: 'Llevad a un superviviente hasta el nivel rojo (43 puntos).', objective: null, count: 0 },
  barricadas: { name: 'Barricadas', goal: 'Coged las herramientas y tapiad las puertas rotas del refugio, sin zombis dentro.', objective: 'tools', count: 2, barricade: true },
  corte: { name: 'Cortar la calle', goal: 'Aparcad dos coches en la zona marcada y dejadla sin zombis.', objective: null, count: 0, cars: true },
  alarma: { name: 'Alarma', goal: 'Coged las 3 cajas. Perdéis si un zombi se activa junto a la alarma.', objective: 'part', count: 3, alarm: true },
  aguantar: { name: 'Aguantar', goal: 'Llevad a un superviviente hasta el nivel naranja (19 puntos).', objective: null, count: 0 },
};

export const DIFFICULTY = {
  easy: { name: 'Fácil', cols: 2, rows: 2, spawns: 2, dark: 0.3 },
  medium: { name: 'Media', cols: 3, rows: 2, spawns: 3, dark: 0.45 },
  hard: { name: 'Difícil', cols: 3, rows: 3, spawns: 4, dark: 0.65 },
};

// Objetivo secundario: opcional, premia con un arma especial.
export const SIDE = {
  coloso: 'Abatid a un coloso.',
  edificios: 'Abrid todos los edificios.',
  buscadores: 'Que los seis hayan buscado alguna vez.',
  ileso: 'Llegad a la ronda 5 sin ninguna herida.',
};

export const CAMPAIGN = ['salida', 'evacuacion', 'fumigacion'];
