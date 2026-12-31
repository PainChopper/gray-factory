// The size of what stands for a task or a ticket in the window: a circle, or a snowman for a task. The only place that
// knows it: the pointer, the names, the arrows, the camera and the drawing ask here. No canvas.
import { clamp } from './numbers.ts';

/** What the tasks are drawn as: snowmen of snow or of sand, or `null`: circles. */
export type GraphLook = 'snow' | 'warm' | null;

/** A round part of a figure; its centre is measured from the place of the node. */
export interface Ball { x: number; y: number; r: number }

export interface Figure {
  /** The radius the figure is drawn by: of a circle, the circle; of a snowman, the one grown or shrunk by its nearness. */
  r: number;
  parts: Ball[];
  /** How far the figure reaches from the place of its node; `side` is the same to the left and to the right. */
  top: number;
  bottom: number;
  side: number;
}

/** A snowman is a square of this many radii, drawn in 100 units; its node stands at the 56th unit from the top. */
export const SNOWMAN_SIZE = 2.7;
export const SNOWMAN_NODE = 56;
/** In the same units: the body and the head. */
export const BODY = { x: 50, y: 66, r: 32 }, HEAD = { x: 50, y: 26, r: 20 };
/** The straw hat of the sand snowman in the same units, as balls: its crown and the two sides of its brim. */
export const HAT: Ball[] = [{ x: 50, y: 13, r: 12 }, { x: 31, y: 13, r: 8 }, { x: 69, y: 13, r: 8 }];

/** The lower on the screen, the nearer: from 0 at the top of the canvas to 1 at its bottom. */
export const nearnessOf = (y: number, height: number) => clamp(y / Math.max(1, height), 0, 1);

/**
 * The figure of a node with the circle radius `r`. `nearness` is that of its place; without it the figure is the
 * largest it can be, for a camera that is not known yet.
 */
export function figureOf(kind: 'task' | 'ticket', r: number, look: GraphLook, nearness = 1): Figure {
  if (!look || kind === 'ticket') return { r, parts: [{ x: 0, y: 0, r }], top: r, bottom: r, side: r };
  const grown = r * (.84 + .38 * nearness), unit = grown * SNOWMAN_SIZE / 100;
  const part = ({ x, y, r: size }: Ball): Ball => ({ x: (x - BODY.x) * unit, y: (y - SNOWMAN_NODE) * unit, r: size * unit });
  const parts = [BODY, HEAD, ...(look === 'warm' ? HAT : [])].map(part);
  return {
    r: grown,
    parts,
    top: -Math.min(...parts.map((p) => p.y - p.r)),
    bottom: (BODY.y + BODY.r - SNOWMAN_NODE) * unit,
    side: BODY.r * unit,
  };
}

/** How far the point (x, y), measured from the place of the node, is from the figure; below 0 inside it. */
export const distanceTo = ({ parts }: Figure, x: number, y: number) => Math.min(...parts.map((p) => Math.hypot(x - p.x, y - p.y) - p.r));

/** How far the figure reaches from the place of its node in the direction (ux, uy) of length 1. */
export function reachOf({ parts }: Figure, ux: number, uy: number): number {
  let reach = 0;
  for (const { x, y, r } of parts) {
    const along = x * ux + y * uy, apart = along * along - (x * x + y * y - r * r);
    if (apart >= 0) reach = Math.max(reach, along + Math.sqrt(apart));
  }
  return reach;
}
