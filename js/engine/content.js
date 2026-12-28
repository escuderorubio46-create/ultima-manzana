export const SURVIVORS = [
  { id: 'vera', name: 'Vera', job: 'cartera', skill: 'freeMove', orange: ['diceMelee', 'range'], red: ['diceRanged', 'tough', 'lucky'] },
  { id: 'bruno', name: 'Bruno', job: 'chatarrero', skill: 'freeSearch', orange: ['damageMelee', 'tough'], red: ['diceMelee', 'diceRanged', 'lucky'] },
  { id: 'nadia', name: 'Nadia', job: 'acróbata', skill: 'slip', orange: ['diceMelee', 'lucky'], red: ['damageMelee', 'diceRanged', 'tough'] },
  { id: 'teo', name: 'Teo', job: 'repartidor', skill: 'sprint', orange: ['diceRanged', 'tough'], red: ['diceMelee', 'range', 'lucky'] },
  { id: 'lola', name: 'Lola', job: 'cocinera', skill: 'matched', orange: ['diceMelee', 'diceRanged'], red: ['damageMelee', 'tough', 'lucky'] },
  { id: 'iker', name: 'Iker', job: 'cazador', skill: 'sniper', orange: ['range', 'lucky'], red: ['diceRanged', 'tough', 'diceMelee'] },
];

export const SKILLS = {
  freeMove: '1 movimiento gratis', freeSearch: '1 búsqueda gratis', slip: 'Escabullirse', sprint: 'Carrera',
  matched: 'Parejas', sniper: 'Puntería', action: '+1 acción', diceMelee: '+1 dado cuerpo a cuerpo',
  diceRanged: '+1 dado a distancia', range: '+1 alcance', damageMelee: '+1 daño cuerpo a cuerpo',
  lucky: 'Afortunado', tough: 'Duro',
};

const w = (name, dice, acc, dmg, min, max, noisy, opens, dual = false) => ({ name, dice, acc, dmg, min, max, noisy, opens, dual });
export const WEAPONS = {
  bat: w('Bate', 1, 3, 1, 0, 0, false, false),
  crowbar: w('Palanca', 1, 4, 1, 0, 0, false, true),
  axe: w('Hacha', 1, 4, 2, 0, 0, true, true),
  knives: w('Cuchillos', 2, 4, 1, 0, 0, false, false, true),
  pistol: w('Pistola', 1, 4, 1, 0, 1, true, false, true),
  shotgun: w('Escopeta', 2, 4, 1, 0, 1, true, false),
  rifle: w('Rifle', 1, 4, 2, 1, 3, true, false),
  chainsaw: w('Sierra mecánica', 5, 5, 2, 0, 0, true, true),
  smg: w('Ametralladora', 5, 5, 1, 0, 2, true, false),
};

export const ITEMS = {
  flashlight: { name: 'Linterna' }, molotov: { name: 'Cóctel incendiario' },
  food: { name: 'Comida' }, aaahh: { name: '¡Aaahh!' },
};
export const cardName = key => (WEAPONS[key] || ITEMS[key]).name;

export const STARTING = ['bat', 'crowbar', 'axe', 'pistol', 'pistol', 'pistol'];
export const EQUIPMENT = { bat: 2, crowbar: 3, axe: 3, knives: 4, pistol: 4, shotgun: 3, rifle: 2, flashlight: 3, molotov: 3, food: 6, aaahh: 4 };
export const EPIC = ['chainsaw', 'smg'];

export const ZOMBIES = {
  walker: { name: 'caminante', hp: 1, xp: 1, reserve: 35, priority: 2 },
  brute: { name: 'robusto', hp: 2, xp: 1, reserve: 14, priority: 1 },
  runner: { name: 'corredor', hp: 1, xp: 1, reserve: 14, priority: 3 },
  colossus: { name: 'coloso', hp: 3, xp: 5, reserve: 1, priority: 1 },
};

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

export const MISSIONS = {
  salida: { name: 'Salida', goal: 'Recoged 3 raciones y llevad a todos a la salida sin zombis en ella.', objective: 'food', count: 3 },
  apagon: { name: 'Apagón', goal: 'Activad los 3 generadores.', objective: 'generator', count: 3 },
  aguantar: { name: 'Aguantar', goal: 'Llevad a un superviviente hasta el nivel rojo (43 puntos).', objective: null, count: 0 },
};

export const DIFFICULTY = {
  easy: { name: 'Fácil', cols: 2, rows: 2, spawns: 2, dark: 0.3, blueColossus: false },
  medium: { name: 'Media', cols: 3, rows: 2, spawns: 3, dark: 0.45, blueColossus: false },
  hard: { name: 'Difícil', cols: 3, rows: 3, spawns: 4, dark: 0.65, blueColossus: true },
};
