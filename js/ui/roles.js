// Qué sabe hacer cada superviviente, para verlo de un vistazo al formar el equipo.
export const ROLES = {
  melee: { name: 'Golpea', color: '#f08a2e', icon: 'hit' },
  shoot: { name: 'Dispara', color: '#ef5a52', icon: 'shoot' },
  move: { name: 'Se mueve', color: '#4aa3ff', icon: 'move' },
  search: { name: 'Busca', color: '#e0b32a', icon: 'search' },
  heal: { name: 'Cura', color: '#3fbf6f', icon: 'medkit' },
  luck: { name: 'Suerte', color: '#b57bee', icon: 'luck' },
};

const BY_SURVIVOR = {
  vera: 'move', bruno: 'search', nadia: 'move', teo: 'move', lola: 'search', iker: 'shoot',
  sara: 'heal', omar: 'shoot', pilar: 'luck', hugo: 'melee', gael: 'luck', luna: 'move',
};

export const roleOf = id => BY_SURVIVOR[id];

export const teamRoles = team => Object.entries(ROLES)
  .map(([key, role]) => ({ key, ...role, count: team.filter(id => BY_SURVIVOR[id] === key).length }));
