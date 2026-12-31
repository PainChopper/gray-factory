// The geometry of a circle cut into sectors: angles, places in a sector and the headings around it. Numbers only: what the
// sectors stand for, only pie.ts knows. The middle of the circle is (0, 0); angles go clockwise from the right.
import { clamp } from './numbers.ts';
import type { Place, Share } from './places.ts';

/** From the angle `from` to `to`, up to the distance `r`. As a `Share`, `u` goes along the angle and `v` along the radius. */
export interface Sector { from: number; to: number; r: number }

const TURN = Math.PI * 2;
/** The space between two circles, beside the room each keeps for itself. */
const APART = 6;
/** No circle is made smaller than this, even where there is no room at all. */
const SMALLEST = 2;
/** A smaller move is no move: it is what the rounding of numbers leaves. */
const STILL = 1e-9;

/** Shares the full turn in proportion to `counts`, clockwise; the middle of the first sector is at `first`. */
export function sectorAngles(counts: readonly number[], first: number): { from: number; to: number }[] {
  const all = counts.reduce((s, n) => s + n, 0) || 1;
  let at = first - counts[0] / all * TURN / 2;
  return counts.map((n) => ({ from: at, to: at += n / all * TURN }));
}

/** The angle of a place from the middle line of the sector, from -PI to PI. */
function offMiddle({ from, to }: Sector, { x, y }: Place): number {
  const off = Math.atan2(y, x) - (from + to) / 2;
  return off - TURN * Math.round(off / TURN);
}

export function placeIn({ from, to, r }: Sector, { u, v }: Share): Place {
  const angle = from + (to - from) * u;
  return { x: Math.cos(angle) * r * v, y: Math.sin(angle) * r * v };
}

/** The share of a place; outside the sector a part of it is below 0 or above 1. */
export const shareIn = (sector: Sector, at: Place): Share =>
  ({ u: .5 + offMiddle(sector, at) / (sector.to - sector.from || 1), v: Math.hypot(at.x, at.y) / (sector.r || 1) });

/** How far from the middle of the circle the walls of the sector leave room for a circle that keeps `margin` from them. */
const nearest = ({ from, to }: Sector, margin: number) => (to - from < Math.PI ? margin / Math.sin((to - from) / 2) : margin);

/** The place in the sector that is `margin` away from its walls, the same one when it is so already. Where there is no room, the rim holds. */
export function holdIn(sector: Sector, at: Place, margin: number): Place {
  const far = Math.hypot(at.x, at.y), off = offMiddle(sector, at);
  const d = Math.max(0, Math.min(Math.max(far, nearest(sector, margin)), sector.r - margin));
  const most = Math.max(0, (sector.to - sector.from) / 2 - Math.asin(Math.min(1, margin / (d || 1))));
  if (d === far && Math.abs(off) <= most) return at;
  const angle = (sector.from + sector.to) / 2 + clamp(off, -most, most);
  return { x: Math.cos(angle) * d, y: Math.sin(angle) * d };
}

/** The radius of the largest circle that the sector has room for. */
export function largestIn({ from, to, r }: Sector): number {
  const sin = to - from < Math.PI ? Math.sin((to - from) / 2) : 1;
  return r * sin / (1 + sin);
}

/**
 * The largest room a task of the sector may keep for itself so that all find a place; `rooms`: what they would like. The
 * larger ones are to be made that small, the others stay as they are.
 */
export function roomIn(sector: Sector, rooms: readonly number[]): number {
  const half = (sector.to - sector.from) / 2;
  const fits = (most: number) => {
    const wide = rooms.map((room) => 2 * Math.min(room, most) + APART), mean = wide.reduce((s, w) => s + w, 0) / wide.length;
    // The middles of the circles have this much of the radius: in a thin sector they stand on it one after another.
    const margin = mean / 2 - APART / 2 + 1, long = Math.max(0, sector.r - margin - nearest(sector, margin)), area = half * long ** 2;
    return 1 + long / mean + .65 * area / (wide.reduce((s, w) => s + w * w, 0) / wide.length) >= wide.length;
  };
  let low = SMALLEST, high = Math.max(SMALLEST, Math.min(Math.max(...rooms), largestIn(sector) - 1));
  if (fits(high)) return high;
  for (let i = 0; i < 20; i++) { const most = (low + high) / 2; if (fits(most)) low = most; else high = most; }
  return low;
}

/** Deals even places to the circles of a sector, each with the radius `r`; who was nearer to the middle or farther to one side stays so. */
export function dealInSector(sector: Sector, list: readonly (Place & { r: number })[]): Share[] {
  const n = list.length, half = (sector.to - sector.from) / 2, cell = Math.sqrt(half * sector.r ** 2 / (n || 1));
  const rings = clamp(Math.round(sector.r / (cell || 1)), 1, Math.max(1, n));
  const out = list.map((p, i) => ({ i, r: p.r, far: Math.hypot(p.x, p.y), off: offMiddle(sector, p) })).sort((a, b) => a.far - b.far);
  const spots = list.map((p) => ({ x: 0, y: 0, r: p.r }));
  for (let ring = 0; ring < rings; ring++) {
    // A ring has as many places as it is long.
    const upTo = (k: number) => Math.round(n * (k / rings) ** 2);
    const line = out.slice(upTo(ring), upTo(ring + 1)).sort((a, b) => a.off - b.off);
    line.forEach(({ i, r }, k) => Object.assign(spots[i], holdIn(sector, placeIn(sector, { u: (k + .5) / line.length, v: (ring + .5) / rings }), r + 1)));
  }
  spread(sector, spots, cell);
  return spots.map((p) => shareIn(sector, p));
}

/** Whether the circles of a sector can make room for each other from where they stand; else they are to be dealt anew. */
export function canPart(sector: Sector, list: readonly (Place & { r: number })[]): boolean {
  const spots = list.map((p) => ({ ...p }));
  spread(sector, spots, 0);
  return !spots.some((p, i) => spots.slice(i + 1).some((q) => Math.hypot(p.x - q.x, p.y - q.y) < p.r + q.r));
}

/** Moves the circles apart until none lies on another, and evenly over their cells. */
function spread(sector: Sector, spots: (Place & { r: number })[], cell: number) {
  const STEPS = 160;
  for (let step = 0; step < STEPS; step++) {
    const even = .06 * Math.max(0, 1 - step / STEPS * 1.5);
    let moved = false;
    for (const [k, p] of spots.entries()) for (const q of spots.slice(k + 1)) {
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), gap = p.r + q.r + APART;
      const move = Math.max(0, gap - d) * .5 + Math.max(0, cell * 1.05 - d) * even;
      if (!move) continue;
      if (move > STILL) moved = true;
      // Two on one spot part along the radius: a thin sector has no other way.
      const [ux, uy] = d > .01 ? [dx / d, dy / d] : [Math.cos(sector.from), Math.sin(sector.from)];
      p.x -= ux * move; p.y -= uy * move; q.x += ux * move; q.y += uy * move;
    }
    for (const p of spots) {
      const held = holdIn(sector, p, p.r + 1);
      if (Math.hypot(held.x - p.x, held.y - p.y) > STILL) moved = true;
      Object.assign(p, held);
    }
    // Who has not moved now will not in a later step either: the pull to the even places only gets weaker.
    if (!moved) return;
  }
}

/** The place for one more circle of the radius `r`: the farthest from those that stand in the sector. */
export function freeInSector(sector: Sector, taken: readonly (Place & { r: number })[], r: number): Share {
  let best = holdIn(sector, placeIn(sector, { u: .5, v: .6 }), r + 1), most = -Infinity;
  if (taken.length) for (let i = 0; i <= 12; i++) for (let j = 0; j <= 24; j++) {
    const at = holdIn(sector, placeIn(sector, { u: j / 24, v: i / 12 }), r + 1);
    const free = Math.min(...taken.map((t) => Math.hypot(t.x - at.x, t.y - at.y) - t.r));
    if (free > most) { most = free; best = at; }
  }
  return shareIn(sector, best);
}

/** The circle as it lies in the window. */
export interface Disc extends Place { r: number }
/** A heading beside the circle: the left end of its line of text, and the point of the rim it belongs to. */
export interface Heading extends Place { w: number; rimX: number; rimY: number }

/** The height of the line of a heading. */
export const HEADING = 18;
/** Headings keep this far from the edges of the window. */
const EDGE = 8;

/** Half of the width of the circle where a line of text at the height `y` would touch it. */
function halfAt({ y: cy, r }: Disc, y: number) {
  const near = Math.max(0, Math.abs(y - cy) - 8), reach = r + 4;
  return near < reach ? Math.sqrt(reach ** 2 - near ** 2) : 0;
}

/**
 * Places the headings of sectors around the circle, `off` from its rim. `list`: the angles of the middles of the sectors and the
 * widths of the texts. No heading lies on another or on the circle: at each side they give way up and down.
 */
export function headingsBeside(list: readonly { angle: number; w: number }[], disc: Disc, off: number): Heading[] {
  const headings = list.map(({ angle, w }) => ({ w, x: 0, y: disc.y + Math.sin(angle) * (disc.r + off), right: Math.cos(angle) >= 0, rimX: disc.x + Math.cos(angle) * disc.r, rimY: disc.y + Math.sin(angle) * disc.r }));
  // So the headings above and below the circle stay in a window that is only as high as the circle.
  const top = disc.y - disc.r - off + 13, bottom = disc.y + disc.r + off - 13;
  for (const side of [true, false]) {
    const column = headings.filter((h) => h.right === side).sort((a, b) => a.y - b.y);
    let free = top;
    for (const h of column) { h.y = Math.max(h.y, free); free = h.y + HEADING; }
    free = bottom;
    for (const h of [...column].reverse()) { h.y = Math.min(h.y, free); free = h.y - HEADING; }
  }
  return headings.map(({ right, ...h }) => {
    const across = Math.sqrt(Math.max(0, (disc.r + off) ** 2 - (h.y - disc.y) ** 2)), away = Math.max(across, halfAt(disc, h.y));
    return { ...h, x: right ? disc.x + away : disc.x - away - h.w };
  });
}

/** The same in a window of the width `width` that is no wider than the circle: the headings go above and below it. */
export function headingsBelow(list: readonly { angle: number; w: number }[], disc: Disc, off: number, width: number): Heading[] {
  const placed: Heading[] = [];
  const headings = list.map(({ angle, w }) => {
    const cos = Math.cos(angle), sin = Math.sin(angle), rimX = disc.x + cos * disc.r, rimY = disc.y + sin * disc.r;
    // To the right of a point at the right, to the left of one at the left. In the window, unless its sector is out of it.
    const x = clamp(disc.x + cos * (disc.r + off) - w * (.5 - clamp(cos * 2, -.5, .5)), Math.min(EDGE, rimX - EDGE), Math.max(width - w - EDGE, rimX - w + EDGE));
    const near = Math.max(0, x - 3 - disc.x, disc.x - x - w - 3), clear = Math.sqrt(Math.max(0, (disc.r + 4) ** 2 - near ** 2)) + 8;
    const down = sin >= 0 ? 1 : -1;
    return { w, x, y: disc.y + down * Math.max(Math.abs(sin) * (disc.r + off), clear), rimX, rimY, down };
  });
  for (const h of [...headings].sort((a, b) => Math.abs(a.y - disc.y) - Math.abs(b.y - disc.y))) {
    for (;;) {
      const under = placed.find((p) => h.x < p.x + p.w + 6 && p.x < h.x + h.w + 6 && Math.abs(h.y - p.y) < HEADING - .01);
      if (!under) break;
      h.y = under.y + h.down * HEADING;
    }
    placed.push(h);
  }
  return headings;
}
