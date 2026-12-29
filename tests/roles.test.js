import test from 'node:test';
import assert from 'node:assert/strict';
import { SURVIVORS } from '../js/engine/content.js';
import { ROLES, roleOf, teamRoles } from '../js/ui/roles.js';
import { ART, ICON_CELLS } from '../js/ui/art.js';

test('cada superviviente tiene un papel con nombre, color y dibujo', () => {
  for (const s of SURVIVORS) {
    const role = ROLES[roleOf(s.id)];
    assert.ok(role, `${s.id} sin papel`);
    assert.ok(role.name && role.color);
    assert.ok(ART[role.icon] || ICON_CELLS[role.icon], `${role.icon} sin dibujo`);
  }
});

test('el resumen del equipo cuenta los papeles, incluidos los que faltan', () => {
  const summary = teamRoles(['hugo', 'iker', 'omar']);
  assert.equal(summary.find(r => r.key === 'shoot').count, 2);
  assert.equal(summary.find(r => r.key === 'melee').count, 1);
  assert.equal(summary.find(r => r.key === 'heal').count, 0);
});

test('las dos recortadas usan dibujo propio y no el de la escopeta', () => {
  assert.equal(ICON_CELLS.cannon, undefined);
  assert.equal(ICON_CELLS.sawedoff, undefined);
  assert.equal(ART.cannon, ART.sawedoff);
});
