import assert from 'node:assert/strict';
import test from 'node:test';
import { ROLES, type Role } from '../model.ts';
import { BLEND_COLORS, NO_TICKETS, ROLE_COLORS, ROLE_PAIRS, blendOf, legendOf, mainRole, ringArcs, roleShares, shadowStops } from './roles.ts';

const tickets = (...roles: Role[]) => roles.map((role) => ({ role }));
const turns = (angle: number) => Math.round((angle / (2 * Math.PI) + .25) * 1000) / 1000; // 0 is the top

test('the shares of a task count its tickets by role, in the order of the roles', () => {
  assert.deepStrictEqual(roleShares(tickets('TESTER', 'CODER', 'CODER', 'ANALYST')), [
    { role: 'ANALYST', count: 1 }, { role: 'CODER', count: 2 }, { role: 'TESTER', count: 1 },
  ]);
  assert.deepStrictEqual(roleShares([]), []);
});

test('the main role has the most tickets, of equal ones the rarer on the board, and nobody without tickets', () => {
  const all = roleShares(tickets('CODER', 'CODER', 'CODER', 'TESTER', 'TESTER', 'ANALYST'));
  const cases: [Role[], Role | null][] = [
    [['CODER', 'CODER', 'ANALYST'], 'CODER'], [['CODER', 'TESTER'], 'TESTER'], [['TESTER', 'ANALYST', 'CODER'], 'ANALYST'], [[], null],
  ];
  for (const [roles, main] of cases) assert.equal(mainRole(roleShares(tickets(...roles)), all), main, roles.join());
});

test('the ring goes clockwise from the top, each role with the share of its tickets', () => {
  const arcs = ringArcs(roleShares(tickets('CODER', 'REVIEWER', 'CODER', 'CODER')));
  assert.deepStrictEqual(arcs.map((a) => [a.role, turns(a.from), turns(a.to)]), [['CODER', 0, .75], ['REVIEWER', .75, 1]]);
});

test('one role blends to its own colour of the mixtures, several to a colour between them by their shares', () => {
  for (const role of ROLES) assert.equal(blendOf(roleShares(tickets(role, role))), BLEND_COLORS[role]);
  // The values are those of the prototype.
  assert.equal(blendOf(roleShares(tickets('ANALYST', 'CODER'))), '#bac834');
  assert.equal(blendOf(roleShares(tickets('ANALYST', 'CODER', 'CODER', 'CODER'))), '#97bf2e');
});

test('the legend has the roles in the colours of the colouring, with the ramps between them for the mixtures', () => {
  assert.deepStrictEqual(legendOf('role').map((e) => [e.role, e.color, e.ramp]), ROLES.map((role) => [role, ROLE_COLORS[role], null]));
  assert.deepStrictEqual(legendOf('blend').map((e) => [e.role, e.color, e.ramp]), ROLES.map((role, i) => [role, BLEND_COLORS[role], i ? [ROLES[i - 1], role] : null]));
  assert.ok(NO_TICKETS.role !== NO_TICKETS.blend);
  assert.deepStrictEqual(ROLE_PAIRS.map(([a, b]) => `${a[0]}${b[0]}`), ['AC', 'AT', 'AR', 'CT', 'CR', 'TR']);
});

test('the colours of a shadow follow the order of the roles, each in the middle of its share', () => {
  const shares = roleShares([{ role: 'REVIEWER' }, { role: 'CODER' }, { role: 'CODER' }, { role: 'ANALYST' }]);
  assert.deepStrictEqual(shadowStops(shares, 'blend'), [[.125, BLEND_COLORS.ANALYST], [.5, BLEND_COLORS.CODER], [.875, BLEND_COLORS.REVIEWER]]);
  // The colouring by state has no colours of roles of its own: it takes those of the ring.
  assert.deepStrictEqual(shadowStops(shares, 'state').map(([, color]) => color), [ROLE_COLORS.ANALYST, ROLE_COLORS.CODER, ROLE_COLORS.REVIEWER]);
  assert.deepStrictEqual(shadowStops([], 'role'), []);
});
