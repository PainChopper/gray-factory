import { findPlace, GAP_Y, overlap } from './freePlace.ts';
import type { Point } from './linePath.ts';
import { applyCardOffsets, isShifted, type CardOffset, type CardOffsets } from './cardDrags.ts';
import { moveLayout, type LayoutPositionedNode, type LayoutRoutedEdge, type TicketLayoutResult } from './picture.ts';

/** A card in sight outweighs any number of those out of it. */
const SEEN_WEIGHT = 1000;
/** A card may slip so much farther under the one the owner has laid over it. */
const SLIP = 20;

/** The drags of the cards of a tree, and whose they are: a card with a drag of neither kind has been pushed aside by the board. */
export interface Drags {
  offsets: CardOffsets;
  /** The cards the owner has dragged himself. */
  byOwner: ReadonlySet<string>;
  /** The tickets that have come to stand by a dragged parent: they stay with it. */
  byParent: ReadonlySet<string>;
}

export const NO_DRAGS: Drags = { offsets: new Map(), byOwner: new Set(), byParent: new Set() };

/** The card is where the owner has put it. */
function isLaid({ offsets, byOwner }: Drags, id: string): boolean {
  return byOwner.has(id) && isShifted(offsets, id);
}

/**
 * How far to move a tree laid out anew, so that its cards leave their places as little as possible: a new ticket at the
 * edge of a tree gives other places to all the rest. `before` are the cards that may stay, those in sight first.
 */
export function stayShift(before: readonly LayoutPositionedNode[], after: readonly LayoutPositionedNode[], isSeen: (n: LayoutPositionedNode) => boolean = () => true): Point {
  const places = new Map(after.map((n) => [n.id, n]));
  const shifts = before.flatMap((n) => {
    const now = places.get(n.id);
    return now ? [{ x: n.x - now.x, y: n.y - now.y, weight: isSeen(n) ? SEEN_WEIGHT : 1 }] : [];
  });
  let best: Point = { x: 0, y: 0 };
  let least = Infinity;
  for (const { x, y } of shifts) {
    const away = shifts.reduce((sum, o) => sum + o.weight * Math.hypot(o.x - x, o.y - y), 0);
    if (away < least - 0.01) [best, least] = [{ x, y }, away];
  }
  return best;
}

/** The drags that leave the cards the owner has dragged where they were `shown`, now that the tree gives them other places. */
function keepDragged(shown: readonly LayoutPositionedNode[], places: readonly LayoutPositionedNode[], drags: Drags): Map<string, CardOffset> {
  const before = new Map(shown.map((n) => [n.id, n]));
  return new Map(
    places.flatMap(({ id, x, y }) => {
      const n = before.get(id);
      return n && isLaid(drags, id) ? [[id, { dx: n.x - x, dy: n.y - y }] as const] : [];
    }),
  );
}

/**
 * The drags that go with new places of the cards of a tree. A card the owner has dragged stays where it was `shown`. A
 * new one stands by its parent, also a dragged one, and stays with that one later on. A card with a new place does not
 * come onto what will not step aside: the dragged cards of the tree, those staying with them and those of `others` that
 * `stays` tells of; it goes aside or down then, and never above its parents by `edges`. A card the owner has laid another
 * one over stays under it, unless it gets much deeper.
 */
function keepPlaces(
  shown: readonly LayoutPositionedNode[],
  places: readonly LayoutPositionedNode[],
  edges: readonly LayoutRoutedEdge[],
  drags: Drags,
  others: readonly LayoutPositionedNode[],
  stays: (n: LayoutPositionedNode) => boolean,
): Drags {
  const before = new Map(shown.map((n) => [n.id, n]));
  // A new ticket has stood nowhere: nobody has laid it over a card.
  const stood = new Map([...others, ...shown].map((n) => [n.id, n]));
  const kept = keepDragged(shown, places, drags);
  const byOwner = new Set(kept.keys());
  const byParent = new Set<string>();
  if (kept.size === 0 && !others.some(stays)) return { offsets: kept, byOwner, byParent };
  const moved = (n: LayoutPositionedNode, drag = kept.get(n.id)) => (drag ? { ...n, x: n.x + drag.dx, y: n.y + drag.dy } : n);
  const held = new Set(byOwner);
  const byId = new Map(places.map((n) => [n.id, n]));
  // From the top down: the parents have their places by then.
  for (const n of [...places].sort((a, b) => a.y - b.y)) {
    const old = before.get(n.id);
    if (byOwner.has(n.id)) continue;
    const parent = n.primaryParentId;
    // A new ticket goes by any drag of its parent; only by the owner's card, or by one staying with it, does it stay.
    const follows = parent !== null && held.has(parent) && (!old || drags.byParent.has(n.id));
    const parentDrag = parent !== null && (!old || follows) ? kept.get(parent) : undefined;
    if (!parentDrag && old && Math.abs(old.x - n.x) < 1 && Math.abs(old.y - n.y) < 1) continue;
    if (follows) {
      held.add(n.id);
      byParent.add(n.id);
    }
    const wanted = moved(n, parentDrag);
    const all = [...places.filter((o) => o !== n).map((o) => moved(o)), ...others];
    const laidOver = (o: LayoutPositionedNode) => {
      const was = stood.get(o.id);
      return old !== undefined && was !== undefined && covers(was, old) > 0 && covers(o, wanted) < covers(was, old) + SLIP * n.height;
    };
    const inTheWay = all.filter((o) => (parentDrag || held.has(o.id) || stays(o)) && !laidOver(o));
    let place: Point = wanted;
    if (inTheWay.some((o) => overlap(o, wanted))) {
      const parents = edges.filter((edge) => edge.kind === 'tree' && edge.to === n.id).map((edge) => moved(byId.get(edge.from)!));
      const y = Math.max(wanted.y, ...parents.map((p) => p.y + p.height + GAP_Y));
      place = findPlace({ x: wanted.x, y }, n.width, n.height, all, { down: true });
    }
    if (place.x !== n.x || place.y !== n.y) kept.set(n.id, { dx: place.x - n.x, dy: place.y - n.y });
  }
  return { offsets: kept, byOwner, byParent };
}

/** The area the two cards share. */
function covers(a: LayoutPositionedNode, b: LayoutPositionedNode): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

/** The tree of the selected task after a change of its tickets or links: laid out anew and put where most of it stays in place. */
export function regrowTree(
  { layout, drags }: { layout: TicketLayoutResult; drags: Drags },
  next: TicketLayoutResult,
  others: readonly LayoutPositionedNode[],
  stays: (n: LayoutPositionedNode) => boolean,
  isSeen?: (n: LayoutPositionedNode) => boolean,
): { layout: TicketLayoutResult; drags: Drags } {
  const shift = stayShift(layout.nodes.filter((n) => !isLaid(drags, n.id) && !drags.byParent.has(n.id)), next.nodes, isSeen);
  const moved = shift.x === 0 && shift.y === 0 ? next : moveLayout(next, shift);
  return { layout: moved, drags: keepPlaces(applyCardOffsets(layout, drags.offsets).nodes, moved.nodes, moved.edges, drags, others, stays) };
}
