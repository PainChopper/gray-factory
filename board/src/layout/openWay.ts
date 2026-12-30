import type { Place } from './freePlace';
import { curveTo, pathPoints, straightTo, type LinePath, type PathPiece } from './linePath.ts';
import type { LayoutPositionedNode } from './picture.ts';

/** Cards at least this far apart sideways are tied from side to side. */
const SIDE_GAP = 20;
/** The heights at which links leave and enter the sides of cards, clear of the arcs of the tree. */
export const TREE_PORT = 0.55;
export const ARC_PORT = 0.75;
/** The rounding of a corner, and the least way up or down before one. */
const CORNER = 26;
const CORNER_MIN = 14;
/** A line nearer than this to a card looks tied to it. */
export const CLEARANCE = 6;
/** How far a way may bulge out of the space between its cards. */
const REACH = 40;
/** Lines nearer than this look like one, when they go so for longer than the length below. */
export const MERGE_GAP = 6;
const MERGE_LENGTH = 16;
/** A piece of a curve that leans less than this goes for a straight one. */
const MERGE_SLOPE = 0.1;
/** The harm to a line: a card over it is worst, then a wrong side of a card, a line it merges with counts for one. */
export const CARD_HARM = 3;
const WRONG_SIDE_HARM = 2;
/** In the search of a place a line that crosses another one counts too, but less. */
export const CROSS_HARM = 0.25;

/** The line goes under the card or along its very edge. */
export function runsUnder(line: readonly number[], n: LayoutPositionedNode): boolean {
  const left = n.x - CLEARANCE;
  const right = n.x + n.width + CLEARANCE;
  const top = n.y - CLEARANCE;
  const bottom = n.y + n.height + CLEARANCE;
  for (let i = 2; i < line.length; i += 2) {
    const [ax, ay, bx, by] = [line[i - 2], line[i - 1], line[i], line[i + 1]];
    if (Math.max(ax, bx) <= left || Math.min(ax, bx) >= right || Math.max(ay, by) <= top || Math.min(ay, by) >= bottom) continue;
    // The heights of the piece where it comes in between the left and the right edge and where it goes out.
    const heightAt = (x: number) => ay + ((x - ax) / (bx - ax)) * (by - ay);
    const [y1, y2] = ax === bx ? [ay, by] : [heightAt(Math.max(left, Math.min(ax, bx))), heightAt(Math.min(right, Math.max(ax, bx)))];
    if (Math.max(y1, y2) > top && Math.min(y1, y2) < bottom) return true;
  }
  return false;
}

/** A curve from the bottom of one card to the top of another. */
export function linkCurve(u: LayoutPositionedNode, v: LayoutPositionedNode): LinePath {
  const x1 = u.x + u.width / 2;
  const y1 = u.y + u.height;
  const x2 = v.x + v.width / 2;
  const y2 = v.y;
  const bend = Math.max(40, Math.abs(y2 - y1) * 0.52);
  return { start: { x: x1, y: y1 }, pieces: [curveTo({ x: x1, y: y1 + bend }, { x: x2, y: y2 - bend }, { x: x2, y: y2 })] };
}

/** A way from the edge of `u` over or under it to the side of `v`: up or down, round the corner, then straight. */
function elbow(u: LayoutPositionedNode, v: LayoutPositionedNode, port: number): Place[] | null {
  const x1 = u.x + u.width / 2;
  const y2 = v.y + v.height * port;
  const down = y2 > u.y + u.height / 2;
  const y1 = down ? u.y + u.height : u.y;
  const x2 = v.x + v.width / 2 > x1 ? v.x : v.x + v.width;
  if ((down ? y2 - y1 : y1 - y2) < CORNER_MIN || Math.abs(x2 - x1) < SIDE_GAP) return null;
  return [{ x: x1, y: y1 }, { x: x1, y: y2 }, { x: x2, y: y2 }];
}

/**
 * The short ways between two cards, the usual one first: from side to side, or from edge to edge when one stands over the
 * other, then those that turn once. Links leave a card at its bottom and come in at its top: a way that does the
 * opposite is easily taken for another link of that card, which counts as harm.
 */
function shortWays(u: LayoutPositionedNode, v: LayoutPositionedNode, port: number): { path: LinePath; harm: number }[] {
  const toRight = v.x + v.width / 2 >= u.x + u.width / 2;
  const [left, right] = toRight ? [u, v] : [v, u];
  const down = v.y + v.height / 2 >= u.y + u.height / 2;
  const [x1, x2] = [u.x + u.width / 2, v.x + v.width / 2];
  const [y1, y2] = down ? [u.y + u.height, v.y] : [u.y, v.y + v.height];
  const bend = Math.max(40, Math.abs(y1 - y2) * 0.52) * (down ? 1 : -1);
  const upright = down ? linkCurve(u, v) : { start: { x: x1, y: y1 }, pieces: [curveTo({ x: x1, y: y1 + bend }, { x: x2, y: y2 - bend }, { x: x2, y: y2 })] };
  if (right.x - left.x - left.width < SIDE_GAP) return [{ path: upright, harm: 0 }];
  const [sx1, sy1] = [toRight ? u.x + u.width : u.x, u.y + u.height * port];
  const [sx2, sy2] = [toRight ? v.x : v.x + v.width, v.y + v.height * port];
  const middle = (sx1 + sx2) / 2;
  const sideways = { start: { x: sx1, y: sy1 }, pieces: [curveTo({ x: middle, y: sy1 }, { x: middle, y: sy2 }, { x: sx2, y: sy2 })] };
  const ways: { path: LinePath; harm: number }[] = [{ path: sideways, harm: 0 }];
  const out = elbow(u, v, port);
  const into = elbow(v, u, port)?.reverse();
  if (out) ways.push({ path: roundCorners(out, CORNER), harm: out[1].y > out[0].y ? 0 : WRONG_SIDE_HARM });
  if (into) ways.push({ path: roundCorners(into, CORNER), harm: into[1].y < into[2].y ? 0 : WRONG_SIDE_HARM });
  if ((down ? y2 - y1 : y1 - y2) >= SIDE_GAP) ways.push({ path: upright, harm: down ? 0 : WRONG_SIDE_HARM });
  return ways;
}

/** A line through the points, its corners rounded by `radius` where there is room for that. */
export function roundCorners(points: readonly Place[], radius: number): LinePath {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  // Two corners share the piece between them.
  const room = (i: number) => (i === 0 || i === lengths.length - 1 ? lengths[i] : lengths[i] / 2);
  const pieces: PathPiece[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    const b = points[i];
    const r = Math.min(radius, room(i - 1), room(i));
    const near = (p: Place, length: number) => ({ x: b.x + (p.x - b.x) * (r / length), y: b.y + (p.y - b.y) * (r / length) });
    const before = near(points[i - 1], lengths[i - 1]);
    pieces.push(straightTo(before.x, before.y), { bends: [b], to: near(points[i + 1], lengths[i]) });
  }
  const end = points.at(-1)!;
  return { start: points[0], pieces: [...pieces, straightTo(end.x, end.y)] };
}

/** A straight piece of a line, up and down or from side to side. */
interface Run {
  upright: boolean;
  /** Its x when it is upright, its y otherwise. */
  at: number;
  start: number;
  end: number;
}

/** A line on the canvas: what a new one must not be taken for. */
export interface DrawnLine {
  from: string;
  to: string;
  points: readonly number[];
  /** The least and the greatest x and y. */
  box: readonly [number, number, number, number];
  runs: readonly Run[];
}

export function drawnLine(from: string, to: string, path: LinePath): DrawnLine {
  const points = pathPoints(path);
  const runs: Run[] = [];
  for (let i = 2; i < points.length; i += 2) {
    const [ax, ay, bx, by] = points.slice(i - 2, i + 2);
    const [w, h] = [Math.abs(ax - bx), Math.abs(ay - by)];
    const upright = w < h;
    if (Math.min(w, h) > MERGE_SLOPE * Math.max(w, h)) continue;
    const [at, start, end] = upright ? [(ax + bx) / 2, Math.min(ay, by), Math.max(ay, by)] : [(ay + by) / 2, Math.min(ax, bx), Math.max(ax, bx)];
    const last = runs.at(-1);
    // A curve comes in many short pieces.
    if (last && last.upright === upright && Math.abs(last.at - at) < MERGE_GAP / 2) [last.start, last.end] = [Math.min(last.start, start), Math.max(last.end, end)];
    else runs.push({ upright, at, start, end });
  }
  const [xs, ys] = [0, 1].map((odd) => points.filter((_, i) => i % 2 === odd));
  return { from, to, points, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], runs };
}

/** The two lines merge for a while, though they neither begin nor end at the same card. */
function runsAlong(a: DrawnLine, b: DrawnLine): boolean {
  return a.from !== b.from && a.to !== b.to && merge(a, b);
}

/** The two lines look like one for a while. */
export function merge(a: DrawnLine, b: DrawnLine): boolean {
  return a.runs.some((p) => b.runs.some((q) => p.upright === q.upright && Math.abs(p.at - q.at) < MERGE_GAP && Math.min(p.end, q.end) - Math.max(p.start, q.start) > MERGE_LENGTH));
}

/** Of the short ways the first one with the least harm: from the cards over it and from the drawn `lines` it merges with. */
export function openWay(u: LayoutPositionedNode, v: LayoutPositionedNode, port: number, nodes: readonly LayoutPositionedNode[], lines: readonly DrawnLine[]): { path: LinePath; line: DrawnLine; harm: number } {
  // The ways hardly leave the space between the two cards.
  const [left, top] = [Math.min(u.x, v.x) - REACH, Math.min(u.y, v.y) - REACH];
  const [right, bottom] = [Math.max(u.x + u.width, v.x + v.width) + REACH, Math.max(u.y + u.height, v.y + v.height) + REACH];
  const between = nodes.filter((n) => n.id !== u.id && n.id !== v.id && n.x < right && n.x + n.width > left && n.y < bottom && n.y + n.height > top);
  const ways = shortWays(u, v, port).map((way) => ({ ...way, line: drawnLine(u.id, v.id, way.path) }));
  let best = { ...ways[0], harm: Infinity };
  for (const { path, line, harm: least } of ways) {
    const harm = least + CARD_HARM * between.filter((n) => runsUnder(line.points, n)).length + lines.filter((other) => runsAlong(line, other)).length;
    if (harm < best.harm) best = { path, line, harm };
    if (harm === 0) break;
  }
  return best;
}

/** The line comes near the card: only then it may run under it. */
export function comesNear({ box: [left, top, right, bottom] }: DrawnLine, n: LayoutPositionedNode): boolean {
  return left < n.x + n.width + CLEARANCE && right > n.x - CLEARANCE && top < n.y + n.height + CLEARANCE && bottom > n.y - CLEARANCE;
}

/** The two lines cross on their way. */
export function crosses(a: DrawnLine, b: DrawnLine): boolean {
  if (a.box[0] > b.box[2] || b.box[0] > a.box[2] || a.box[1] > b.box[3] || b.box[1] > a.box[3]) return false;
  const [p, q] = [a.points, b.points];
  const side = (ax: number, ay: number, bx: number, by: number, x: number, y: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  for (let i = 2; i < p.length; i += 2) {
    const [ax, ay, bx, by] = [p[i - 2], p[i - 1], p[i], p[i + 1]];
    for (let j = 2; j < q.length; j += 2) {
      const [cx, cy, dx, dy] = [q[j - 2], q[j - 1], q[j], q[j + 1]];
      if (Math.max(ax, bx) < Math.min(cx, dx) || Math.max(cx, dx) < Math.min(ax, bx) || Math.max(ay, by) < Math.min(cy, dy) || Math.max(cy, dy) < Math.min(ay, by)) continue;
      if (side(ax, ay, bx, by, cx, cy) * side(ax, ay, bx, by, dx, dy) < 0 && side(cx, cy, dx, dy, ax, ay) * side(cx, cy, dx, dy, bx, by) < 0) return true;
    }
  }
  return false;
}
