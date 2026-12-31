// How a snowman goes to its place in another view: it waddles there like a penguin and sits down in a puff of snow.
// No canvas: snowman.ts draws it, and the pointer and the arrows ask here where the figure is.
import type { Ball, Figure } from './figure.ts';
import { seenAt } from './flight.ts';
import type { Graph, GraphNode, TaskNode } from './forces.ts';
import { clamp } from './numbers.ts';
import type { Place } from './places.ts';

/** The way of a snowman that flies (`TaskNode.trip`) and is then pushed to its place by the others, and its landing. */
export interface Run {
  /** Where it was in the last frame, in the graph. */
  x: number; y: number;
  /** The steps it has made. */
  steps: number;
  /** The milliseconds it has hardly moved for since the flight. */
  calm: number;
  /** The milliseconds since it has sat down; nothing while it is on the way. */
  landed: number | null;
}

/** A slow step is this many radii long. */
const STEP = .5;
/** A fast snowman takes longer steps, so that the eye can follow them: never more of them in a second. */
const MOST_STEPS = 8;
/** It sits down when it has made less than so many radii in a second for so many milliseconds: a flight ends in a crowd that still parts. */
const SLOW = 2, CALM = 120;
/** The most it leans to a side, in radians, and rises over the ground, in radii. */
const LEAN = .24, HOP = .16;
/** The milliseconds of a landing, and of the puff of snow or sand from under it. */
const SIT = 300, PUFF = 650;
/** How much lower a snowman gets when it plumps down. */
const SQUASH = .24;
/** The balls of a puff. */
const PUFF_BALLS = 16;

/**
 * Takes the snowmen as far as the graph has: `part` as in `DrawFrame`, `ms` since the last frame. `runs`: there are
 * snowmen, and the reader has not asked for less motion. True while one is sitting down: the graph may be at rest by then.
 */
export function moveRuns(graph: Graph, part: number, ms: number, runs: boolean): boolean {
  let busy = false;
  for (const t of graph.tasks) {
    if (!runs || !t.on || t.held) { t.run = null; continue; }
    const { x, y } = seenAt(t, part);
    if (t.trip && t.run?.landed !== null) t.run = { x, y, steps: 0, calm: 0, landed: null };
    const { run } = t;
    if (!run) continue;
    if (!t.trip) busy = true;
    if (run.landed !== null) {
      run.landed += ms;
      if (run.landed >= PUFF) t.run = null;
      continue;
    }
    const way = Math.hypot(x - run.x, y - run.y) / t.rTo, speed = way * 1000 / Math.max(1, ms);
    run.steps += way / (STEP + speed / MOST_STEPS);
    run.x = x; run.y = y;
    run.calm = t.trip || speed > SLOW ? 0 : run.calm + ms;
    if (run.calm >= CALM) run.landed = 0;
  }
  return busy;
}

/** The part of the full swing: a snowman that has only moved aside by less than a step hardly waddles or plumps down. */
const forceOf = ({ steps }: Run) => Math.min(1, steps);

/** What a snowman does with its body; all zeros is how it stands. */
interface Pose {
  /** To the right from -1 to 1: the foot of the other side is in the air and shows its toe. */
  lean: number;
  /** From 0 to 1: how far it is pressed down by the landing. */
  sunk: number;
}

/** The one place that says how the figure of a node differs from a standing one; nothing: it stands. */
export function poseOf(n: GraphNode): Pose | null {
  if (n.kind === 'ticket' || !n.run) return null;
  const { steps, landed } = n.run, at = Math.min(1, (landed ?? 0) / SIT);
  return {
    // Neighbours are not in step: each begins with another part of it. The last step ends while the snowman goes down.
    lean: forceOf(n.run) * Math.sin(Math.PI * (steps + n.id * .618)) * Math.max(0, 1 - at * 3),
    // Down at once, up slowly.
    sunk: forceOf(n.run) * Math.sin(Math.PI * at ** .6),
  };
}

/** The pose as a matrix of a canvas whose origin is the place of the node: the figure turns and sinks on its base. */
type Move = [number, number, number, number, number, number];

export function moveOf(n: GraphNode, { r, bottom }: Figure): Move | null {
  const pose = poseOf(n);
  if (!pose) return null;
  const cos = Math.cos(LEAN * pose.lean), sin = Math.sin(LEAN * pose.lean), wide = 1 + SQUASH * .6 * pose.sunk, high = 1 - SQUASH * pose.sunk;
  return [cos * wide, sin * wide, -sin * high, cos * high, sin * high * bottom, bottom - cos * high * bottom - HOP * r * Math.abs(pose.lean)];
}

/** Where a point of the standing figure is seen now, both measured from the node. */
export function pointNow(n: GraphNode, figure: Figure, x: number, y: number): Place {
  const [a, b, c, d, e, f] = moveOf(n, figure) ?? [1, 0, 0, 1, 0, 0];
  return { x: a * x + c * y + e, y: b * x + d * y + f };
}

/** The figure where it is seen now, for the pointer and the arrows. */
export const figureNow = (n: GraphNode, figure: Figure): Figure =>
  (poseOf(n) ? { ...figure, parts: figure.parts.map(({ x, y, r }) => ({ ...pointNow(n, figure, x, y), r })) } : figure);

/** The balls of the puff around a snowman that has just come, measured from its node, and how thick it still is, from 0 to 1. */
export function puffOf(n: TaskNode, { r, bottom }: Figure): { balls: Ball[]; alpha: number } | null {
  if (!n.run || n.run.landed === null) return null;
  const at = clamp(n.run.landed / PUFF, 0, 1), out = 1 - (1 - at) ** 3;
  const balls = Array.from({ length: PUFF_BALLS }, (_, i): Ball => {
    // To the left and to the right by turns, scattered evenly; the farther, the lower and the smaller.
    const side = i % 2 ? 1 : -1, far = (i * .618) % 1, up = (i * .37) % 1;
    return { x: side * r * (.4 + out * (.35 + 1.15 * far)), y: bottom - r * (.15 + out * .9 * up * (1.1 - far)), r: r * (.12 + out * (.26 - .1 * far) - .16 * at) };
  });
  return { balls, alpha: forceOf(n.run) * (1 - at) };
}
