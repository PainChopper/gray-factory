// How a task goes over the graph: at once with its tickets, or in flight to its place in another view.
import type { GraphNode, TaskNode } from './forces.ts';
import type { Place } from './places.ts';

/** So near to its goal a task has arrived. */
const ARRIVED = 3;
/** A flight ends after so many ticks anyway: the goal may keep moving away. */
const LONGEST = 200;

/** Where a node is seen: `part` of the way from the last tick to this one; what is held is at once under the pointer. */
export function seenAt(n: GraphNode, part: number): Place {
  const t = (n.kind === 'ticket' ? n.task : n).held ? 1 : part;
  return { x: n.px + (n.x - n.px) * t, y: n.py + (n.y - n.py) * t };
}

/**
 * Moves a task and takes its tickets along, but not one that is held: it stays under the pointer. `whole`: the last tick
 * is moved too, so that it does not show as motion.
 */
export function shift(t: TaskNode, dx: number, dy: number, whole = false) {
  for (const n of [t, ...t.tickets]) {
    if (n !== t && n.held) continue;
    n.x += dx; n.y += dy;
    if (whole) { n.px += dx; n.py += dy; }
  }
}

/** One tick of a flight: the task gathers speed, then slows down at the goal. `trip` is 0 once it is there. */
export function fly(t: TaskNode, goal: Place) {
  const pull = Math.min(.05, .004 + .0011 * t.trip);
  t.vx = (t.vx + (goal.x - t.x) * pull) * .6; t.vy = (t.vy + (goal.y - t.y) * pull) * .6;
  shift(t, t.vx, t.vy);
  t.trip++;
  if (Math.hypot(goal.x - t.x, goal.y - t.y) < ARRIVED || t.trip > LONGEST) t.trip = 0;
}
