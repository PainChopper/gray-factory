import { pathPoints, type LinePath, type Point } from './linePath.ts';

/** The points of the drawn lines, x and y in turn; the lines of a layout are kept as objects while they stay in place. */
const pointsByEdge = new WeakMap<object, number[]>();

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
export function nearestEdge<E extends { path: LinePath }>(edges: readonly E[], point: Point, reach: number): E | undefined {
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
