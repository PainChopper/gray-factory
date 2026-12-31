import { GAP_X, GAP_Y } from './freePlace.ts';
import type { Point } from './linePath.ts';
import { openWay, TREE_PORT } from './openWay.ts';
import { CARD_H, CARD_W, type LayoutPositionedNode } from './picture.ts';

/** The room the carried cards get when they are moved: a card wide or high, so that the two are told apart at any zoom. */
const ROOM = { x: CARD_W, y: CARD_H };
/** With no less than the room between two cards they stand beside the tree already. */
const LEAST_ROOM = { x: GAP_X, y: GAP_Y };
/** Farther than this they are brought up to the tree: the way back from a wide tree leaves few of its cards, far away. */
const MOST_ROOM = 2 * CARD_W;
/** How much farther they may go to have their arrows in sight: so many pixels for a unit of harm, as for a called ticket. */
const HARM_COST = 1600;
/** So many of the cheapest places are looked at: with a hundred arrows all of them would take a second. */
const MOST_PLACES = 40;
/** So much higher or lower than the card at its other end a card has its arrow go between two rows. */
const BETWEEN_ROWS = [-(CARD_H * TREE_PORT + GAP_Y / 2), CARD_H * (1 - TREE_PORT) + GAP_Y / 2];
const EPSILON = 0.01;
/** The field is about twice as wide as it is high: a canvas that grows in height is made smaller sooner. */
export const TALL_COST = 2;

interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function areaOf(nodes: readonly LayoutPositionedNode[]): Area {
  return {
    left: Math.min(...nodes.map((n) => n.x)),
    top: Math.min(...nodes.map((n) => n.y)),
    right: Math.max(...nodes.map((n) => n.x + n.width)),
    bottom: Math.max(...nodes.map((n) => n.y + n.height)),
  };
}

/** How far apart two cards stand, sideways and up and down together. */
export function wayBetween(a: LayoutPositionedNode, b: LayoutPositionedNode): number {
  return Math.max(a.x - b.x - b.width, b.x - a.x - a.width, 0) + Math.max(a.y - b.y - b.height, b.y - a.y - a.height, 0);
}

const moved = (n: LayoutPositionedNode, { x, y }: Point): LayoutPositionedNode => ({ ...n, x: n.x + x, y: n.y + y });

const SIDES = ['left', 'right', 'above', 'below'] as const;
type Side = (typeof SIDES)[number];

const axisOf = (side: Side) => (side === 'left' || side === 'right' ? 'x' : 'y');

/** The free room between the tree and the rest on that side of it; below zero when the rest is not wholly there. */
function roomOn(side: Side, tree: Area, rest: Area): number {
  switch (side) {
    case 'left':
      return tree.left - rest.right;
    case 'right':
      return rest.left - tree.right;
    case 'above':
      return tree.top - rest.bottom;
    case 'below':
      return rest.top - tree.bottom;
  }
}

const standsOn = (side: Side, tree: Area, rest: Area) => roomOn(side, tree, rest) >= LEAST_ROOM[axisOf(side)] - EPSILON;

/** How far the rest has to move away from the tree to have its room on that side; below zero when it has more. */
const wayTo = (side: Side, tree: Area, rest: Area) => ROOM[axisOf(side)] - roomOn(side, tree, rest);

function shiftTo(side: Side, way: number): Point {
  const by = side === 'left' || side === 'above' ? -way : way;
  return axisOf(side) === 'x' ? { x: by, y: 0 } : { x: 0, y: by };
}

const STAY: Point = { x: 0, y: 0 };

/**
 * How far to move the carried cards, all alike, so that they stand beside the tree. They go to the left or to the
 * right, and there to the height, where the arrows between the two are the shortest and the least hidden by cards, and
 * the canvas grows the least. `arrows` are the ends of these arrows, the one of the tree first. What stands on
 * any side of the tree already, also above or below it, stays, unless it is far away.
 */
export function standApart(tree: readonly LayoutPositionedNode[], carried: readonly LayoutPositionedNode[], arrows: readonly (readonly [own: LayoutPositionedNode, called: LayoutPositionedNode])[]): Point {
  if (tree.length === 0 || carried.length === 0) return STAY;
  const own = areaOf(tree);
  const rest = areaOf(carried);
  if (SIDES.some((side) => standsOn(side, own, rest)) && SIDES.every((side) => roomOn(side, own, rest) <= MOST_ROOM)) return STAY;
  const costOf = ({ x, y }: Point) => {
    const ways = arrows.reduce((sum, [a, b]) => sum + wayBetween(a, moved(b, { x, y })), 0);
    const width = Math.max(own.right, rest.right + x) - Math.min(own.left, rest.left + x);
    const height = Math.max(own.bottom, rest.bottom + y) - Math.min(own.top, rest.top + y);
    return ways + width + TALL_COST * height;
  };
  /** What hides the arrows with the cards there. Past `limit` it does not matter how much more. */
  const harmAt = (shift: Point, limit: number) => {
    const nodes = [...tree, ...carried.map((n) => moved(n, shift))];
    const byId = new Map(nodes.map((n) => [n.id, n]));
    let harm = 0;
    for (const [a, b] of arrows) {
      if (harm >= limit) break;
      harm += openWay(byId.get(a.id)!, byId.get(b.id)!, TREE_PORT, nodes, []).harm;
    }
    return harm;
  };
  // As it stands, level with the top or the bottom of the tree, or with one of the arrows straight or between two rows.
  const levels = new Set([0, own.top - rest.top, own.bottom - rest.bottom, ...arrows.flatMap(([a, b]) => [0, ...BETWEEN_ROWS].map((by) => a.y - b.y + by))]);
  const places = (['left', 'right'] as const).flatMap((side) => {
    const { x } = shiftTo(side, wayTo(side, own, rest));
    return [...levels].map((y) => ({ shift: { x, y }, cost: costOf({ x, y }) }));
  });
  let best = STAY;
  let least = Infinity;
  for (const { shift, cost } of places.sort((a, b) => a.cost - b.cost).slice(0, MOST_PLACES)) {
    if (cost >= least) break;
    const total = cost + HARM_COST * harmAt(shift, (least - cost) / HARM_COST);
    if (total < least) [best, least] = [shift, total];
  }
  return best;
}

/** How far the carried cards go on, and with them every other card that `takes` tells of. */
export interface Push {
  by: Point;
  takes: (n: LayoutPositionedNode) => boolean;
}

/**
 * How the carried cards go on after the tree has changed from `before`: straight away from it, unless there is still room.
 * The side is the one where most of `steady` stood, some of the carried cards or all of them. The nearest carried card
 * that stood clear of the tree there gets its room, and whatever stands no more than a card before it, or behind it, goes
 * as far. So no two cards come one over the other, and nothing that goes is left on the tree. Without a card in `before`,
 * as when the owner has dragged them all, `steady` goes to the nearest side.
 */
export function keepApart(before: readonly LayoutPositionedNode[], tree: readonly LayoutPositionedNode[], carried: readonly LayoutPositionedNode[], steady: readonly LayoutPositionedNode[]): Push | null {
  if (tree.length === 0) return null;
  const [was, own] = [areaOf(before), areaOf(tree)];
  const clear = (side: Side, nodes: readonly LayoutPositionedNode[]) => nodes.filter((n) => standsOn(side, was, areaOf([n])));
  const most = Math.max(...SIDES.map((side) => clear(side, steady).length));
  if (most === 0) return null;
  const stood = SIDES.filter((side) => clear(side, steady).length === most).map((side) => ({ side, rest: areaOf(clear(side, before.length > 0 ? carried : steady)) }));
  if (stood.some(({ side, rest }) => standsOn(side, own, rest))) return null;
  const { side, rest } = stood.reduce((a, b) => (wayTo(b.side, own, b.rest) < wayTo(a.side, own, a.rest) ? b : a));
  const nearest = roomOn(side, own, rest) - ROOM[axisOf(side)];
  return { by: shiftTo(side, wayTo(side, own, rest)), takes: (n) => roomOn(side, own, areaOf([n])) >= nearest - EPSILON };
}
