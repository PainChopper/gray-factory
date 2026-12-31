// The colourings of the circles by the roles of the tickets: the colours and the numbers behind the ring, the mixture and
// the legend. No React and no canvas.
import { ROLES, type Role } from '../model.ts';
import { clamp } from './numbers.ts';

/** `state`: the colour of the state; `role`: a ring of the shares of the roles; `blend`: one colour mixed by them. */
export type ColorMode = 'state' | 'role' | 'blend';

export const ROLE_COLORS: Record<Role, string> = { ANALYST: '#ffd84d', CODER: '#5fc48e', TESTER: '#f07b4f', REVIEWER: '#d08cf0' };
/** The mixtures have colours of their own, chosen so that the mixtures can be told apart. */
export const BLEND_COLORS: Record<Role, string> = { ANALYST: '#fdd93f', CODER: '#70b529', TESTER: '#e6740c', REVIEWER: '#e85eac' };
/** A task with no tickets in each colouring; the grey of a mixture is darker than any mixture. */
export const NO_TICKETS = { role: '#8b979a', blend: '#59646a' };

export const rolePalette = (color: ColorMode) => (color === 'blend' ? BLEND_COLORS : ROLE_COLORS);

export interface RoleShare {
  role: Role;
  count: number;
}

/** How many tickets of each role there are, in the order of the roles; a role without tickets is left out. */
export const roleShares = (tickets: readonly { role: Role }[]): RoleShare[] =>
  ROLES.map((role) => ({ role, count: tickets.filter((t) => t.role === role).length })).filter((s) => s.count > 0);

/**
 * The role with the most tickets of a task; of equal ones the one that is rarer on the whole board, whose shares are `all`.
 * A task without tickets has none.
 */
export function mainRole(shares: readonly RoleShare[], all: readonly RoleShare[]): Role | null {
  const onBoard = (role: Role) => all.find((s) => s.role === role)?.count ?? 0;
  return [...shares].sort((a, b) => b.count - a.count || onBoard(a.role) - onBoard(b.role))[0]?.role ?? null;
}

const total = (shares: readonly RoleShare[]) => shares.reduce((sum, s) => sum + s.count, 0);

/**
 * The colour stops along the shadow of a snowman, from the snowman to its far end: the roles in their order, each with its
 * colour in the middle of its share, so that one flows into the next. No tickets: no stops.
 */
export function shadowStops(shares: readonly RoleShare[], color: ColorMode): [at: number, color: string][] {
  const all = total(shares), palette = rolePalette(color);
  let from = 0;
  return shares.map(({ role, count }) => {
    const at = from + count / all / 2;
    from += count / all;
    return [Math.min(1, at), palette[role]];
  });
}

/** The arcs of a ring, in radians clockwise from the top. */
export function ringArcs(shares: readonly RoleShare[]): { role: Role; from: number; to: number }[] {
  const all = total(shares);
  let from = -Math.PI / 2;
  return shares.map(({ role, count }) => {
    const arc = { role, from, to: from + (count / all) * Math.PI * 2 };
    from = arc.to;
    return arc;
  });
}

// OKLab: the middle between two colours looks like the middle, and it is what `linear-gradient(in oklab, …)` shows in the legend.
const times = (matrix: number[][], v: number[]) => matrix.map((row) => row.reduce((s, x, i) => s + x * v[i], 0));
const TO_LMS = [[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]];
const TO_LAB = [[.2104542553, .793617785, -.0040720468], [1.9779984951, -2.428592205, .4505937099], [.0259040371, .7827717662, -.808675766]];
const FROM_LAB = [[1, .3963377774, .2158037573], [1, -.1055613458, -.0638541728], [1, -.0894841775, -1.291485548]];
const FROM_LMS = [[4.0767416621, -3.3077115913, .2309699292], [-1.2684380046, 2.6097574011, -.3413193965], [-.0041960863, -.7034186147, 1.707614701]];

const toLab = (hex: string) => {
  const linear = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4));
  return times(TO_LAB, times(TO_LMS, linear).map(Math.cbrt));
};
const fromLab = (lab: number[]) => '#' + times(FROM_LMS, times(FROM_LAB, lab).map((v) => v ** 3)).map((v) => clamp(v, 0, 1))
  .map((v) => Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)).toString(16).padStart(2, '0')).join('');

const blends = new Map<string, string>();

/** The one colour of a task with these shares, which are not empty. Asked for in every frame, so it is kept. */
export function blendOf(shares: readonly RoleShare[]): string {
  const key = shares.map((s) => s.role + s.count).join();
  let color = blends.get(key);
  if (!color) {
    const all = total(shares), labs = shares.map(({ role, count }) => ({ lab: toLab(BLEND_COLORS[role]), part: count / all }));
    color = fromLab([0, 1, 2].map((i) => labs.reduce((s, { lab, part }) => s + lab[i] * part, 0)));
    if (blends.size > 2000) blends.clear();
    blends.set(key, color);
  }
  return color;
}

/** The roles of the legend under the graph; `ramp`: the pair whose mixtures lie before the role. */
export const legendOf = (color: 'role' | 'blend') =>
  ROLES.map((role, i) => {
    const ramp: [Role, Role] | null = color === 'blend' && i ? [ROLES[i - 1], role] : null;
    return { role, color: rolePalette(color)[role], ramp };
  });

/** Every two roles, for the mixtures of the settings. */
export const ROLE_PAIRS: [Role, Role][] = ROLES.flatMap((a, i) => ROLES.slice(i + 1).map((b): [Role, Role] => [a, b]));
