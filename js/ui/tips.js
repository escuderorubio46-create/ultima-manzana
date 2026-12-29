// Consejos cortos para la primera partida. Cada uno sale una vez.
const TIPS = [
  { key: 'stuck', when: (s, me) => s.zombies.some(z => z.zone === me.zone),
    text: 'Hay zombis contigo: salir cuesta 1 acción extra por cada uno. Atacar suele salir más a cuenta.' },
  { key: 'move', when: () => true, text: 'Tienes 3 acciones por superviviente. Pulsa Mover y elige una zona resaltada.' },
  { key: 'door', when: (s, me) => s.board.edges.some(e => e.door && !e.open && (e.a === me.zone || e.b === me.zone)),
    text: 'Para abrir puertas hace falta palanca, hacha o sierra en la mano. Abrir un edificio puede sacar zombis.' },
  { key: 'search', when: (s, me) => s.board.zones[me.zone].kind === 'building',
    text: 'Dentro de un edificio puedes Buscar armas y comida, una vez por turno y sin zombis.' },
  { key: 'noise', when: s => s.zombies.length > 0, text: 'Los zombis van a por quien ven; si no ven a nadie, hacia el ruido. Pulsa «Ver rutas».' },
  { key: 'team', when: s => s.round > 1, text: 'Intercambiad armas en la misma zona y hablad antes de disparar donde haya compañeros.' },
];

export function nextTip(state, you, seen) {
  if (seen.includes('off') || state.result) return null;
  const me = state.survivors.find(s => s.ownerId === you && !s.done && !s.escaped);
  if (!me || state.players[state.turn].id !== you) return null;
  return TIPS.find(t => !seen.includes(t.key) && t.when(state, me)) || null;
}
