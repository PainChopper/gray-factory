import { polyline, straightTo, type LinePath } from './linePath.ts';
import type { LayoutPositionedNode, LayoutRoutedEdge } from './picture.ts';

/** The room an arc takes: its vertical run and, for a `cycle` arc, its label to the right of it. */
const ARC_CARD_GAP = 22;
const ARC_LINE_GAP = 12;
const ARC_CLEAR = 4;
const ARC_LABEL_DX = 5;
const ARC_LABEL_W = 84;
const ARC_LABEL_HALF_H = 7;
const ARC_RADIUS = 12;
/** A `forward` link between neighbours of a row is a straight arrow, and the layout keeps this much room for it. */
export const DIRECT_GAP = 72;
/** Cards dragged closer than this leave no room for a straight arrow: the link goes round as a side arc. */
const DIRECT_MIN_GAP = 24;

type CardRect = Pick<LayoutPositionedNode, 'id' | 'x' | 'y' | 'width' | 'height'>;
type SideLink = Pick<LayoutRoutedEdge, 'from' | 'to' | 'kind'>;

/**
 * The straight path from one card to another at about the same height with no card between them, or nothing. It keeps off
 * the heights at which side arcs leave (0.45) and enter (0.35) the right edge of the left card.
 */
function directPath(u: CardRect, v: CardRect, cards: readonly CardRect[]): LinePath | undefined {
  const [left, right] = u.x < v.x ? [u, v] : [v, u];
  const leftEnd = left.x + left.width;
  if (right.x - leftEnd < DIRECT_MIN_GAP || Math.abs(left.y - right.y) > left.height / 2) return undefined;
  let y = left.y + left.height * 0.65;
  if (y > right.y + right.height - 10) y = left.y + left.height * 0.2;
  const blocked = cards.some(
    (c) => c !== left && c !== right && c.x < right.x && c.x + c.width > leftEnd && c.y < y && c.y + c.height > y,
  );
  if (blocked) return undefined;
  const [atLeft, atRight] = [{ x: leftEnd, y }, { x: right.x, y }];
  return u === left ? polyline([atLeft, atRight]) : polyline([atRight, atLeft]);
}

/**
 * Routes the `forward` and `cycle` arcs: a `forward` link between neighbours goes straight, the rest go to the right of
 * their cards. It depends only on the links and the card places. `right` is the canvas width the side arcs ask for.
 */
export function routeSideArcs(links: readonly SideLink[], cards: readonly CardRect[]): { edges: LayoutRoutedEdge[]; right: number } {
  const byId = new Map<string, CardRect>(cards.map((c) => [c.id, c]));
  const straight = links.map((edge) =>
    edge.kind === 'forward' ? directPath(byId.get(edge.from)!, byId.get(edge.to)!, cards) : undefined,
  );
  const arcs = links.filter((_, i) => straight[i] === undefined).map((edge) => {
    const u = byId.get(edge.from)!;
    const v = byId.get(edge.to)!;
    const from = { x: u.x + u.width, y: u.y + u.height * 0.45 };
    const to = { x: v.x + v.width, y: v.y + v.height * 0.35 };
    return { edge, from, to, top: Math.min(from.y, to.y), bottom: Math.max(from.y, to.y), x: 0, labelY: undefined as number | undefined };
  });

  type Arc = (typeof arcs)[number];
  const placed: Arc[] = [];

  const labelMeets = (x: number, y: number, left: number, right: number, top: number, bottom: number): boolean =>
    x + ARC_LABEL_DX < right + ARC_CLEAR &&
    x + ARC_LABEL_DX + ARC_LABEL_W > left - ARC_CLEAR &&
    y - ARC_LABEL_HALF_H < bottom &&
    y + ARC_LABEL_HALF_H > top;

  const lineFits = (arc: Arc, x: number): boolean =>
    cards.every((c) => c.y >= arc.bottom || c.y + c.height <= arc.top || x >= c.x + c.width + ARC_CARD_GAP || x <= c.x - 2 * ARC_CLEAR) &&
    placed.every(
      (o) =>
        (Math.abs(o.x - x) >= ARC_LINE_GAP || o.top > arc.bottom + ARC_LINE_GAP || arc.top > o.bottom + ARC_LINE_GAP) &&
        (o.labelY === undefined || !labelMeets(o.x, o.labelY, x, x, arc.top, arc.bottom)),
    );

  /**
   * The height for the label of an arc at `x`, nearest to the middle of the arc and clear of cards, lines and labels.
   * A height where no other arc runs across the label is preferred. A short arc has no free place between its ends:
   * the label may then sit just above or below them.
   */
  const findLabelY = (arc: Arc, x: number, others: readonly Arc[]): number | undefined => {
    const middle = (arc.top + arc.bottom) / 2;
    let crossed: number | undefined;
    for (let offset = 0; offset <= (arc.bottom - arc.top) / 2 + 2 * ARC_LABEL_HALF_H; offset++) {
      for (const y of [middle - offset, middle + offset]) {
        const free =
          cards.every((c) => !labelMeets(x, y, c.x, c.x + c.width, c.y, c.y + c.height)) &&
          others.every(
            (o) =>
              !labelMeets(x, y, o.x, o.x, o.top, o.bottom) &&
              (o.labelY === undefined ||
                !labelMeets(x, y, o.x + ARC_LABEL_DX, o.x + ARC_LABEL_DX + ARC_LABEL_W, o.labelY - ARC_LABEL_HALF_H, o.labelY + ARC_LABEL_HALF_H)),
          );
        if (!free) continue;
        const clear = others.every((o) =>
          [o.from, o.to].every((end) => !labelMeets(x, y, end.x, o.x, end.y - 1, end.y + 1)),
        );
        if (clear) return y;
        crossed ??= y;
      }
    }
    return crossed;
  };

  // Short arcs go first and take the nearer places. Each takes the leftmost place right of both of its cards.
  for (const arc of [...arcs].sort((a, b) => a.bottom - a.top - (b.bottom - b.top) || a.top - b.top)) {
    const minX = Math.max(arc.from.x, arc.to.x) + ARC_CARD_GAP;
    // A place can only open right after something: a card, a line or a label.
    const rights = [
      ...cards.map((c) => c.x + c.width),
      ...placed.flatMap((o) => (o.labelY === undefined ? [o.x] : [o.x, o.x + ARC_LABEL_DX + ARC_LABEL_W])),
    ];
    const candidates = rights
      .flatMap((right) => [right + ARC_CLEAR - ARC_LABEL_DX, right + ARC_CLEAR, right + ARC_LINE_GAP, right + ARC_CARD_GAP])
      .filter((x) => x > minX)
      .sort((a, b) => a - b);
    // The last candidate is right of everything, so one of them always fits.
    for (const x of [minX, ...candidates]) {
      if (!lineFits(arc, x)) continue;
      const labelY = arc.edge.kind === 'cycle' ? findLabelY(arc, x, placed) : undefined;
      if (arc.edge.kind === 'cycle' && labelY === undefined) continue;
      arc.x = x;
      arc.labelY = labelY;
      placed.push(arc);
      break;
    }
  }

  // With every line in place, labels step off the horizontal runs of the arcs placed after them.
  for (const arc of placed.filter((o) => o.edge.kind === 'cycle')) {
    arc.labelY = findLabelY(arc, arc.x, placed.filter((o) => o !== arc))!;
  }

  const sideEdges = arcs.map(({ edge, from, to, top, bottom, x, labelY }): LayoutRoutedEdge => {
    const down = to.y >= from.y ? 1 : -1;
    const r = Math.min(ARC_RADIUS, (bottom - top) / 2);
    const path: LinePath = {
      start: from,
      pieces: [
        straightTo(x - r, from.y),
        { bends: [{ x, y: from.y }], to: { x, y: from.y + down * r } },
        straightTo(x, to.y - down * r),
        { bends: [{ x, y: to.y }], to: { x: x - r, y: to.y } },
        straightTo(to.x, to.y),
      ],
    };

    return {
      id: `${edge.from}->${edge.to}:${edge.kind}`,
      from: edge.from,
      to: edge.to,
      kind: edge.kind,
      path,
      labelPos: labelY === undefined ? undefined : { x: x + ARC_LABEL_DX, y: labelY },
    };
  });
  let side = 0;
  const edges = links.map((edge, i): LayoutRoutedEdge => {
    const path = straight[i];
    if (path === undefined) return sideEdges[side++];
    const { from, to, kind } = edge;
    return { id: `${from}->${to}:${kind}`, from, to, kind, path };
  });
  const right = Math.max(0, ...arcs.map((arc) => arc.x + (arc.labelY === undefined ? 0 : ARC_LABEL_DX + ARC_LABEL_W) + 8));
  return { edges, right };
}
