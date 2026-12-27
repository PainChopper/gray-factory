interface Point {
  x: number;
  y: number;
}

/** How many straight pieces a curve is measured by. */
const CURVE_PIECES = 24;

/** The points of the drawn lines, x and y in turn; the lines of a layout are kept as objects while they stay in place. */
const pointsByEdge = new WeakMap<object, number[]>();

/** The points of a path made of `M`, `L`, `Q` and `C`, all the commands the layout draws with: x and y in turn. */
export function pathPoints(path: string): number[] {
  const points: number[] = [];
  for (const [, command, args] of path.matchAll(/([MLQC])([^MLQC]*)/g)) {
    const n = (args.match(/-?[\d.]+(?:e[+-]?\d+)?/g) ?? []).map(Number);
    if (command === 'M' || command === 'L') {
      points.push(n[0], n[1]);
      continue;
    }
    const [x0, y0] = points.slice(-2);
    // A quadratic curve is a cubic one with both its handles on the way to the single control point.
    const [x1, y1, x2, y2, x3, y3] =
      command === 'C' ? n : [x0 + (2 * (n[0] - x0)) / 3, y0 + (2 * (n[1] - y0)) / 3, n[2] + (2 * (n[0] - n[2])) / 3, n[3] + (2 * (n[1] - n[3])) / 3, n[2], n[3]];
    for (let i = 1; i <= CURVE_PIECES; i++) {
      const t = i / CURVE_PIECES;
      const s = 1 - t;
      const [a, b, c, d] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
      points.push(a * x0 + b * x1 + c * x2 + d * x3, a * y0 + b * y1 + c * y2 + d * y3);
    }
  }
  return points;
}

/** The squared distance from a point to a line. */
function distance2(points: readonly number[], { x, y }: Point): number {
  let least = Infinity;
  for (let i = 0; i + 3 < points.length; i += 2) {
    const [ax, ay] = [points[i], points[i + 1]];
    const [dx, dy] = [points[i + 2] - ax, points[i + 3] - ay];
    const length2 = dx * dx + dy * dy;
    const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length2));
    const [ex, ey] = [ax + t * dx - x, ay + t * dy - y];
    least = Math.min(least, ex * ex + ey * ey);
  }
  return least;
}

/** The line nearest to the point, no farther than `reach`; all in the units of the canvas. */
export function nearestEdge<E extends { path: string }>(edges: readonly E[], point: Point, reach: number): E | undefined {
  let best: E | undefined;
  let least = reach * reach;
  for (const edge of edges) {
    let points = pointsByEdge.get(edge);
    if (!points) pointsByEdge.set(edge, (points = pathPoints(edge.path)));
    const away = distance2(points, point);
    if (away <= least) {
      least = away;
      best = edge;
    }
  }
  return best;
}
