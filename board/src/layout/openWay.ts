import { curveTo, pathPoints, straightTo, type LinePath, type PathPiece, type Point } from './linePath.ts';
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

// The search of a place measures thousands of lines for one click: `piecesIn` makes no array per point and `crosses`
// none per pair of pieces, and `runsUnder` makes none for a piece that does not come near the card.

/** The line goes under the card or along its very edge. */
export function runsUnder(line: readonly number[], n: LayoutPositionedNode): boolean {
  const left = n.x - CLEARANCE;
  const right = n.x + n.width + CLEARANCE;
  const top = n.y - CLEARANCE;
  const bottom = n.y + n.height + CLEARANCE;
  for (let i = 2; i < line.length; i += 2) {
    const ax = line[i - 2], ay = line[i - 1], bx = line[i], by = line[i + 1];
    if ((ax <= left && bx <= left) || (ax >= right && bx >= right) || (ay <= top && by <= top) || (ay >= bottom && by >= bottom)) continue;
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
function elbow(u: LayoutPositionedNode, v: LayoutPositionedNode, port: number): Point[] | null {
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
export function roundCorners(points: readonly Point[], radius: number): LinePath {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  // Two corners share the piece between them.
  const room = (i: number) => (i === 0 || i === lengths.length - 1 ? lengths[i] : lengths[i] / 2);
  const pieces: PathPiece[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    const b = points[i];
    const r = Math.min(radius, room(i - 1), room(i));
    const near = (p: Point, length: number) => ({ x: b.x + (p.x - b.x) * (r / length), y: b.y + (p.y - b.y) * (r / length) });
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
    const ax = points[i - 2], ay = points[i - 1], bx = points[i], by = points[i + 1];
    const w = Math.abs(ax - bx), h = Math.abs(ay - by);
    const upright = w < h;
    if (Math.min(w, h) > MERGE_SLOPE * Math.max(w, h)) continue;
    const [at, start, end] = upright ? [(ax + bx) / 2, Math.min(ay, by), Math.max(ay, by)] : [(ay + by) / 2, Math.min(ax, bx), Math.max(ax, bx)];
    const last = runs.at(-1);
    // A curve comes in many short pieces.
    if (last && last.upright === upright && Math.abs(last.at - at) < MERGE_GAP / 2) [last.start, last.end] = [Math.min(last.start, start), Math.max(last.end, end)];
    else runs.push({ upright, at, start, end });
  }
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (let i = 0; i < points.length; i += 2) {
    left = Math.min(left, points[i]);
    right = Math.max(right, points[i]);
    top = Math.min(top, points[i + 1]);
    bottom = Math.max(bottom, points[i + 1]);
  }
  return { from, to, points, box: [left, top, right, bottom], runs };
}

/** The two lines merge for a while, though they neither begin nor end at the same card. */
function runsAlong(a: DrawnLine, b: DrawnLine): boolean {
  return a.from !== b.from && a.to !== b.to && merge(a, b);
}

/** The two lines look like one for a while. */
export function merge(a: DrawnLine, b: DrawnLine): boolean {
  if (a.box[0] > b.box[2] + MERGE_GAP || b.box[0] > a.box[2] + MERGE_GAP || a.box[1] > b.box[3] + MERGE_GAP || b.box[1] > a.box[3] + MERGE_GAP) return false;
  return a.runs.some((p) => b.runs.some((q) => p.upright === q.upright && Math.abs(p.at - q.at) < MERGE_GAP && Math.min(p.end, q.end) - Math.max(p.start, q.start) > MERGE_LENGTH));
}

/** Of the short ways the first one with the least harm: from the cards over it and from the drawn `lines` it merges with. */
export function openWay(u: LayoutPositionedNode, v: LayoutPositionedNode, port: number, nodes: readonly LayoutPositionedNode[], lines: readonly DrawnLine[]): { path: LinePath; line: DrawnLine; harm: number } {
  let best: { path: LinePath; line: DrawnLine; harm: number } | undefined;
  for (const { path, harm: least } of shortWays(u, v, port)) {
    const line = drawnLine(u.id, v.id, path);
    let harm = least;
    for (const n of nodes) if (comesNear(line, n) && n.id !== u.id && n.id !== v.id && runsUnder(line.points, n)) harm += CARD_HARM;
    if (best && harm >= best.harm) continue;
    for (const other of lines) if (runsAlong(line, other)) harm++;
    if (!best || harm < best.harm) best = { path, line, harm };
    if (harm === 0) break;
  }
  // There is always at least one way.
  return best!;
}

/** The line comes near the card: only then it may run under it. */
export function comesNear({ box }: DrawnLine, n: LayoutPositionedNode): boolean {
  return box[0] < n.x + n.width + CLEARANCE && box[2] > n.x - CLEARANCE && box[1] < n.y + n.height + CLEARANCE && box[3] > n.y - CLEARANCE;
}

/** Where the pieces of the line begin that come into the box. */
function piecesIn(points: readonly number[], [left, top, right, bottom]: DrawnLine['box']): number[] {
  const starts: number[] = [];
  for (let i = 0; i + 3 < points.length; i += 2) {
    const ax = points[i], ay = points[i + 1], bx = points[i + 2], by = points[i + 3];
    if ((ax >= left || bx >= left) && (ax <= right || bx <= right) && (ay >= top || by >= top) && (ay <= bottom || by <= bottom)) starts.push(i);
  }
  return starts;
}

/** The two lines cross on their way. */
export function crosses(a: DrawnLine, b: DrawnLine): boolean {
  if (a.box[0] > b.box[2] || b.box[0] > a.box[2] || a.box[1] > b.box[3] || b.box[1] > a.box[3]) return false;
  const [p, q] = [a.points, b.points];
  const side = (ax: number, ay: number, bx: number, by: number, x: number, y: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  const near = piecesIn(q, a.box);
  for (const i of piecesIn(p, b.box)) {
    const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3];
    const [left, right, top, bottom] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)];
    for (const j of near) {
      const cx = q[j], cy = q[j + 1], dx = q[j + 2], dy = q[j + 3];
      if ((cx < left && dx < left) || (cx > right && dx > right) || (cy < top && dy < top) || (cy > bottom && dy > bottom)) continue;
      if (side(ax, ay, bx, by, cx, cy) * side(ax, ay, bx, by, dx, dy) < 0 && side(cx, cy, dx, dy, ax, ay) * side(cx, cy, dx, dy, bx, by) < 0) return true;
    }
  }
  return false;
}
