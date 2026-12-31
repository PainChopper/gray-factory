// A view that gives every task a region to stand in, and the forces inside a region. What shape the regions have, only the
// view knows: see grid.ts for the columns and the tiles.
import type { Graph, GraphEdge, GraphNode, TaskNode } from './forces.ts';
import { fly, shift } from './flight.ts';
import { clamp } from './numbers.ts';
import type { Place, Share } from './places.ts';

export interface Region {
  /** The side of the square that each circle of the region has for itself. */
  cell: number;
  /** The width of a name, in pixels of the window. */
  wide: number;
}

/** The part of the graph that the names of a region keep to. */
export interface NameRoom { left: number; right: number; top: number; bottom: number }

export interface Field {
  regionOf: (t: TaskNode) => Region;
  /** Where a place of the region of the task lies now. */
  placeOf: (t: TaskNode, share: Share) => Place;
  /** The point nearest to `at` that is `margin` away from the walls; `spare` more where there is much room. */
  inside: (n: GraphNode, at: Place, margin: number, spare: number) => Place;
  nameRoomOf: (t: TaskNode) => NameRoom;
  /** What is shown has changed: lays out the regions and gives a goal to every task without one. */
  arrange: (graph: Graph) => void;
}

/** The warmth of a graph, which its tasks keep up while they fly to another view. */
export const VIEW_TRIP_HEAT = .45;

/** The push of two tasks of one region, as a part of their distance `d`: each keeps the others one cell away. */
export function pushApart(a: TaskNode, b: TaskNode, d: number, cell: number, repulsion: number, heat: number): number {
  const range = cell * (.75 + .35 * Math.min(2, Math.sqrt(repulsion))) + (a.room + b.room) * .25;
  return d < range ? (range - d) / d * .1 * heat : 0;
}

/** The spring of a link between two tasks `fa` and `fb`, or their tickets. */
export function pullInField(field: Field, e: GraphEdge, fa: TaskNode, fb: TaskNode, length: number, heat: number) {
  // Those on the way are not held back, and a link of tickets does not pull the tasks.
  if (fa.trip || fb.trip || e.kind === 'ticket') return;
  const { a, b, share } = e, region = field.regionOf(fa);
  const dx = b.x + b.vx - a.x - a.vx, dy = b.y + b.vy - a.y - a.vy, d = Math.sqrt(dx * dx + dy * dy) || 1;
  if (region !== field.regionOf(fb)) {
    // A link to another region only draws the circle to that side of its own.
    const f = 3.2 * Math.min(1, e.pull * 2) * heat / d;
    a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
    return;
  }
  const rest = Math.max(a.room + b.room + 12, region.cell * .85) + (length - 50) * .3;
  const f = (d - rest) / d * e.pull * .5 * heat;
  a.vx += dx * f * share; a.vy += dy * f * share;
  b.vx -= dx * f * (1 - share); b.vy -= dy * f * (1 - share);
}

/** One tick of a circle that nobody holds, under the force (fx, fy). */
export function moveInField(field: Field, n: GraphNode, fx: number, fy: number) {
  if (n.kind === 'task') {
    if (n.trip && n.goal) { fly(n, field.placeOf(n, n.goal)); return; }
    if (n.pin) {
      const { x, y } = field.inside(n, field.placeOf(n, n.pin), n.room + 1, 0);
      n.vx = n.vy = 0;
      shift(n, x - n.x, y - n.y);
      return;
    }
  }
  n.vx = (n.vx + fx) * .6; n.vy = (n.vy + fy) * .6;
  const next = { x: n.x + n.vx, y: n.y + n.vy };
  const flies = n.kind === 'ticket' && n.task.trip > 0;
  const { x, y } = flies ? next : field.inside(n, next, (n.kind === 'task' ? n.room : n.rTo) + 1, n.kind === 'task' ? 5 : 0);
  if (x !== next.x) n.vx = 0;
  if (y !== next.y) n.vy = 0;
  if (n.kind === 'task') shift(n, x - n.x, y - n.y);
  else { n.x = x; n.y = y; }
}

/** `margin` and as much of `spare` as a wall of the length `size` can give: where more than three circles stand side by side. */
export const wallMargin = (size: number, margin: number, spare: number) => Math.min(margin + clamp((size / margin - 6) * 2, 0, spare), size / 2);
