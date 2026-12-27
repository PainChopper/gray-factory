import { findPlace, GAP_Y, NEAREST, overlap, type Place } from './freePlace.ts';
import { applyCardOffsets, isShifted, moveLayout, type CardOffset, type CardOffsets, type LayoutPositionedNode, type LayoutRoutedEdge, type TicketLayoutResult } from './ticketLayout.ts';

/** A card in sight outweighs any number of those out of it. */
const SEEN_WEIGHT = 1000;
/** A card may slip so much farther under the one the owner has laid over it. */
const SLIP = 20;

/**
 * How far to move a tree laid out anew, so that its cards leave their places as little as possible: a new ticket at the
 * edge of a tree gives other places to all the rest. `before` are the cards that may stay, those in sight first.
 */
export function stayShift(before: readonly LayoutPositionedNode[], after: readonly LayoutPositionedNode[], isSeen: (n: LayoutPositionedNode) => boolean = () => true): Place {
  const places = new Map(after.map((n) => [n.id, n]));
  const shifts = before.flatMap((n) => {
    const now = places.get(n.id);
    return now ? [{ x: n.x - now.x, y: n.y - now.y, weight: isSeen(n) ? SEEN_WEIGHT : 1 }] : [];
  });
  let best: Place = { x: 0, y: 0 };
  let least = Infinity;
  for (const { x, y } of shifts) {
    const away = shifts.reduce((sum, o) => sum + o.weight * Math.hypot(o.x - x, o.y - y), 0);
    if (away < least - 0.01) [best, least] = [{ x, y }, away];
  }
  return best;
}

/** The drags that leave the cards the owner has dragged where they were `shown`, now that the tree gives them other places. */
export function keepDragged(shown: readonly LayoutPositionedNode[], places: readonly LayoutPositionedNode[], offsets: CardOffsets): Map<string, CardOffset> {
  const before = new Map(shown.map((n) => [n.id, n]));
  return new Map(
    places.flatMap(({ id, x, y }) => {
      const n = before.get(id);
      return n && isShifted(offsets, id) ? [[id, { dx: n.x - x, dy: n.y - y }] as const] : [];
    }),
  );
}

/**
 * The drags that go with new places of the cards of a tree. A card the owner has dragged stays where it was `shown`. A
 * new one stands by its parent, also a dragged one. A card with a new place does not come onto what will not step aside:
 * the dragged cards of the tree and those of `others` that `stays` tells of; it goes aside or down then, and never above
 * its parents by `edges`. A card the owner has laid another one over stays under it, unless it gets much deeper.
 */
export function keepPlaces(
  shown: readonly LayoutPositionedNode[],
  places: readonly LayoutPositionedNode[],
  edges: readonly LayoutRoutedEdge[],
  offsets: CardOffsets,
  others: readonly LayoutPositionedNode[],
  stays: (n: LayoutPositionedNode) => boolean = () => false,
): Map<string, CardOffset> {
  const before = new Map(shown.map((n) => [n.id, n]));
  const kept = keepDragged(shown, places, offsets);
  if (kept.size === 0 && !others.some(stays)) return kept;
  const moved = (n: LayoutPositionedNode, drag = kept.get(n.id)) => (drag ? { ...n, x: n.x + drag.dx, y: n.y + drag.dy } : n);
  const dragged = new Set(kept.keys());
  const byId = new Map(places.map((n) => [n.id, n]));
  // From the top down: the parents have their places by then.
  for (const n of [...places].sort((a, b) => a.y - b.y)) {
    const old = before.get(n.id);
    if (dragged.has(n.id) || (old && Math.abs(old.x - n.x) < 1 && Math.abs(old.y - n.y) < 1)) continue;
    const parentDrag = old || n.primaryParentId === null ? undefined : kept.get(n.primaryParentId);
    const wanted = moved(n, parentDrag);
    const all = [...places.filter((o) => o !== n).map((o) => moved(o)), ...others];
    const laidOver = (o: LayoutPositionedNode) => old !== undefined && covers(before.get(o.id) ?? o, old) > 0 && covers(o, n) < covers(before.get(o.id) ?? o, old) + SLIP * n.height;
    const inTheWay = parentDrag ? all : all.filter((o) => (dragged.has(o.id) || stays(o)) && !laidOver(o));
    let place: Place = wanted;
    if (inTheWay.some((o) => overlap(o, wanted))) {
      const parents = edges.filter((edge) => edge.kind === 'tree' && edge.to === n.id).map((edge) => moved(byId.get(edge.from)!));
      const y = Math.max(wanted.y, ...parents.map((p) => p.y + p.height + GAP_Y));
      place = findPlace({ x: wanted.x, y }, n.width, n.height, all, { ...NEAREST, down: true });
    }
    if (place.x !== n.x || place.y !== n.y) kept.set(n.id, { dx: place.x - n.x, dy: place.y - n.y });
  }
  return kept;
}

/** The area the two cards share. */
function covers(a: LayoutPositionedNode, b: LayoutPositionedNode): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

/** The tree of the selected task after a change of its tickets or links: laid out anew and put where most of it stays in place. */
export function regrowTree(
  { layout, offsets }: { layout: TicketLayoutResult; offsets: CardOffsets },
  next: TicketLayoutResult,
  others: readonly LayoutPositionedNode[],
  stays: (n: LayoutPositionedNode) => boolean,
  isSeen?: (n: LayoutPositionedNode) => boolean,
): { layout: TicketLayoutResult; offsets: CardOffsets } {
  const shift = stayShift(layout.nodes.filter((n) => !isShifted(offsets, n.id)), next.nodes, isSeen);
  const moved = shift.x === 0 && shift.y === 0 ? next : moveLayout(next, shift);
  return { layout: moved, offsets: keepPlaces(applyCardOffsets(layout, offsets).nodes, moved.nodes, moved.edges, offsets, others, stays) };
}
