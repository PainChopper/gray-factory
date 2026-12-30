export interface Point {
  x: number;
  y: number;
}

/**
 * A piece of a line from where the former one ends to `to`. The points it bends towards: none for a straight piece, one
 * for a rounded corner (a quadratic curve), two for a cubic curve.
 */
export interface PathPiece {
  bends: readonly [] | readonly [Point] | readonly [Point, Point];
  to: Point;
}

/** The way of a line in numbers. The text that SVG needs is made of it only when the line is drawn. */
export interface LinePath {
  start: Point;
  pieces: readonly PathPiece[];
}

/** How many straight pieces a curve is measured by. */
const CURVE_PIECES = 24;

export function straightTo(x: number, y: number): PathPiece {
  return { bends: [], to: { x, y } };
}

/** A curve that leaves towards `out` and comes in from `into`. */
export function curveTo(out: Point, into: Point, to: Point): PathPiece {
  return { bends: [out, into], to };
}

/** A line of straight pieces through the points. */
export function polyline([start, ...rest]: readonly [Point, ...Point[]]): LinePath {
  return { start, pieces: rest.map(({ x, y }) => straightTo(x, y)) };
}

/** The `d` of an SVG path. */
export function pathText({ start, pieces }: LinePath): string {
  const commands = pieces.map(({ bends, to }) => `${['L', 'Q', 'C'][bends.length]} ${[...bends, to].map(({ x, y }) => `${x} ${y}`).join(', ')}`);
  return [`M ${start.x} ${start.y}`, ...commands].join(' ');
}

export function movePath({ start, pieces }: LinePath, dx: number, dy: number): LinePath {
  const move = ({ x, y }: Point): Point => ({ x: x + dx, y: y + dy });
  const moveBends = (bends: PathPiece['bends']): PathPiece['bends'] => {
    if (bends.length === 0) return bends;
    return bends.length === 1 ? [move(bends[0])] : [move(bends[0]), move(bends[1])];
  };
  return { start: move(start), pieces: pieces.map(({ bends, to }) => ({ bends: moveBends(bends), to: move(to) })) };
}

/** The point of a cubic curve at the share `t` of it. */
export function curveAt(t: number, from: Point, out: Point, into: Point, to: Point): Point {
  const s = 1 - t;
  const [a, b, c, d] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  return { x: a * from.x + b * out.x + c * into.x + d * to.x, y: a * from.y + b * out.y + c * into.y + d * to.y };
}

/** The points a line is measured by, x and y in turn: the ends of its straight pieces and many points along its curves. */
export function pathPoints({ start, pieces }: LinePath): number[] {
  const points = [start.x, start.y];
  let from = start;
  for (const { bends, to } of pieces) {
    if (bends.length === 0) {
      points.push(to.x, to.y);
    } else {
      // A quadratic curve is a cubic one with both its handles on the way to the single control point.
      const towards = (end: Point): Point => ({ x: end.x + (2 * (bends[0].x - end.x)) / 3, y: end.y + (2 * (bends[0].y - end.y)) / 3 });
      const [out, into] = bends.length === 2 ? bends : [towards(from), towards(to)];
      for (let i = 1; i <= CURVE_PIECES; i++) {
        const { x, y } = curveAt(i / CURVE_PIECES, from, out, into, to);
        points.push(x, y);
      }
    }
    from = to;
  }
  return points;
}

/** The heights a line goes through, by the same points. */
export function pathHeights(path: LinePath): number[] {
  return pathPoints(path).filter((_, i) => i % 2 === 1);
}
