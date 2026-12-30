import { movePath, pathHeights } from './linePath.ts';
import { linkCurve } from './openWay.ts';
import { PAD_X, PAD_Y, type LayoutPositionedNode, type TicketLayoutResult } from './picture.ts';
import { routeSideArcs } from './sideArcs.ts';

/** How far a card stands from the place the layout gave it: the owner has dragged it, or the board has moved it. */
export interface CardOffset {
  dx: number;
  dy: number;
}

export type CardOffsets = ReadonlyMap<string, CardOffset>;

const SHIFT_EPSILON = 0.01;

/** The card stands away from its place. */
export function isShifted(offsets: CardOffsets, id: string): boolean {
  const offset = offsets.get(id);
  return offset !== undefined && (Math.abs(offset.dx) >= SHIFT_EPSILON || Math.abs(offset.dy) >= SHIFT_EPSILON);
}

/**
 * The layout with the dragged cards moved. A link between two cards moved alike keeps its route; a link with otherwise
 * moved ends becomes a plain curve from the bottom of one card to the top of the other. Without a moved card the layout
 * itself is returned.
 */
export function applyCardOffsets(layout: TicketLayoutResult, offsets: CardOffsets): TicketLayoutResult {
  const shifts = new Map<string, CardOffset>();
  const nodes = layout.nodes.map((node) => {
    if (!isShifted(offsets, node.id)) return node;
    const offset = offsets.get(node.id)!;
    shifts.set(node.id, offset);
    return { ...node, x: node.x + offset.dx, y: node.y + offset.dy };
  });
  if (shifts.size === 0) return layout;

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const arcs = routeSideArcs(
    layout.edges.filter((e) => e.kind === 'forward' || e.kind === 'cycle'),
    nodes,
  );
  const arcById = new Map(arcs.edges.map((e) => [e.id, e]));
  const still: CardOffset = { dx: 0, dy: 0 };
  const heights = nodes.flatMap((n) => [n.y, n.y + n.height]);
  const edges = layout.edges.map((edge) => {
    const arc = arcById.get(edge.id);
    if (arc) return arc;
    if (!shifts.has(edge.from) && !shifts.has(edge.to)) return edge;
    const a = shifts.get(edge.from) ?? still;
    const b = shifts.get(edge.to) ?? still;
    if (Math.abs(a.dx - b.dx) < SHIFT_EPSILON && Math.abs(a.dy - b.dy) < SHIFT_EPSILON) {
      return { ...edge, path: movePath(edge.path, a.dx, a.dy) };
    }
    const path = linkCurve(byId.get(edge.from)!, byId.get(edge.to)!);
    heights.push(...pathHeights(path));
    return { ...edge, path, bent: true };
  });

  const left = Math.min(...nodes.map((n) => n.x)) - PAD_X;
  const top = Math.min(...heights) - PAD_Y;
  return {
    ...layout,
    nodes,
    edges,
    left,
    top,
    width: Math.max(arcs.right, ...nodes.map((n) => n.x + n.width + PAD_X)) - left,
    height: Math.max(...heights) + PAD_Y - top,
  };
}

/** The card and every card under it by the primary parent: what a branch drag moves. */
export function branchIds(nodes: readonly LayoutPositionedNode[], rootId: string): Set<string> {
  const ids = new Set([rootId]);
  for (const id of ids) {
    for (const n of nodes) if (n.primaryParentId === id) ids.add(n.id);
  }
  return ids;
}

/** The drags after the card `cardId` has been brought to `to`, and the rest of `ids` as far with it. */
export function dragCards(nodes: readonly LayoutPositionedNode[], offsets: CardOffsets, ids: ReadonlySet<string>, cardId: string, to: { x: number; y: number }): CardOffsets {
  const card = nodes.find((n) => n.id === cardId);
  if (!card) return offsets;
  const next = new Map(offsets);
  for (const { id } of nodes) {
    if (!ids.has(id)) continue;
    const from = offsets.get(id) ?? { dx: 0, dy: 0 };
    next.set(id, { dx: from.dx + to.x - card.x, dy: from.dy + to.y - card.y });
  }
  return next;
}
