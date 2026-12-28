import type { LinkDirection, LinkStrength, TicketLink } from '../model';
import { pathPoints } from './edgeHit.ts';

export interface LayoutTicketNodeInput {
  id: string;
}

export interface LayoutTicketEdgeInput {
  from: string;
  to: string;
  strength: LinkStrength;
  direction: LinkDirection;
  sections: readonly string[];
  mutual: boolean;
}

export interface LayoutTicketGraphOptions {
  gapX?: number;
  rankGap?: number;
  fanWrapThreshold?: number;
  fanColumns?: number;
}

/** `folder` is the plain line from the folder of another task to its ticket. */
export type LayoutEdgeKind = 'tree' | 'cycle' | 'forward' | 'folder';

export interface LayoutPositionedNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rank: number;
  primaryParentId: string | null;
  /** A real mutual dependency runs through this ticket. */
  hasCycle: boolean;
}

export interface LayoutRoutedEdge {
  id: string;
  from: string;
  to: string;
  kind: LayoutEdgeKind;
  strength: LinkStrength;
  sections: string[];
  path: string;
  /** Left edge and vertical middle of the label of a `cycle` arc; other edges have no label. */
  labelPos?: { x: number; y: number };
  /** The x of the vertical run of an arc, right of both of its cards. */
  laneX?: number;
  /** A drag has turned the route of the layout into a plain curve. */
  bent?: boolean;
}

export interface TicketLayoutStats {
  directEdgeCount: number;
  cycleEdgeCount: number;
  cycleNodeIds: string[];
  wrappedFanCount: number;
}

export interface TicketLayoutResult {
  nodes: LayoutPositionedNode[];
  edges: LayoutRoutedEdge[];
  /** The left and the top edge of the canvas: below zero when a card stands left of or above the automatic layout. */
  left: number;
  top: number;
  width: number;
  height: number;
  stats: TicketLayoutStats;
}

interface InternalNode {
  id: string;
  num: number;
  w: number;
  h: number;
  x: number;
  y: number;
  isDummy: boolean;
  bary: number;
}

/** A link between two tickets of one canvas, sorted out for drawing. */
export interface CanvasLink {
  from: string;
  to: string;
  strength: LinkStrength;
  direction: LinkDirection;
  sections: string[];
  mutual: boolean;
  kind: LayoutEdgeKind;
}

interface FanGroup {
  parentId: string;
  rank: number;
  kids: InternalNode[];
  cols: number;
  colCardW: number;
  /** The gap after each column but the last. */
  colGaps: number[];
  gridW: number;
  gridStartX: number;
  extraRightW: number;
  rowHeights: number[];
  rowOffsets: number[];
  totalHeight: number;
  gutterX: number;
}

interface PackBlock {
  desiredX: number;
  width: number;
  gapAfter: number;
}

/** The left edge of a fan column, from the left edge of its grid. */
function colLeft(fg: FanGroup, col: number): number {
  return fg.colGaps.slice(0, col).reduce((s, g) => s + fg.colCardW + g, 0);
}

/** Projects desired X positions onto non-overlapping intervals with minimum squared displacement (PAVA). */
function packOptimalX(blocks: readonly PackBlock[]): number[] {
  const n = blocks.length;
  if (n === 0) return [];
  const offsets: number[] = new Array(n);
  offsets[0] = 0;
  for (let i = 1; i < n; i++) {
    offsets[i] = offsets[i - 1] + blocks[i - 1].width + blocks[i - 1].gapAfter;
  }

  const pools: Array<{ sumZ: number; count: number; start: number; end: number }> = [];
  for (let i = 0; i < n; i++) {
    const z = blocks[i].desiredX - offsets[i];
    pools.push({ sumZ: z, count: 1, start: i, end: i });
    while (pools.length >= 2) {
      const last = pools[pools.length - 1];
      const prev = pools[pools.length - 2];
      if (prev.sumZ / prev.count > last.sumZ / last.count) {
        prev.sumZ += last.sumZ;
        prev.count += last.count;
        prev.end = last.end;
        pools.pop();
      } else {
        break;
      }
    }
  }

  const result: number[] = new Array(n);
  for (const pool of pools) {
    const u = pool.sumZ / pool.count;
    for (let i = pool.start; i <= pool.end; i++) {
      result[i] = u + offsets[i];
    }
  }
  return result;
}

/** The size of a ticket card in the tree; `TicketTreeView` draws the card at the same size. */
export const CARD_W = 220;
export const CARD_H = 132;
export const DEFAULT_GAP_X = 24;
const DEFAULT_RANK_GAP = 54;
const FAN_GAP_X = 20;
const FAN_GAP_Y = 26;
const FAN_GUTTER = 18;
const DUMMY_W = 16;
const DUMMY_GAP = 14;
export const PAD_X = 34;
export const PAD_Y = 24;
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

export function ticketNumber(id: string): number {
  const digits = Number.parseInt(id.slice(1), 10);
  return Number.isNaN(digits) ? 0 : digits;
}

/** Deterministic structural key for caching layout across 5-second auto-refreshes without node jumps. */
export function computeLayoutStructuralKey(
  nodes: readonly LayoutTicketNodeInput[],
  links: readonly TicketLink[],
): string {
  const nodeIds = new Set(nodes.map((n) => n.id));
  const nodePart = [...nodes]
    .sort((a, b) => ticketNumber(a.id) - ticketNumber(b.id) || a.id.localeCompare(b.id))
    .map((n) => n.id)
    .join(',');
  const edgePart = links
    .filter((l) => l.from !== l.to && nodeIds.has(l.from) && nodeIds.has(l.to))
    .map((l) => `${l.from}>${l.to}:${l.strength[0]}:${l.direction[0]}${l.mutual ? 'm' : ''}`)
    .sort()
    .join(',');
  return `${nodePart}|${edgePart}`;
}

type CardRect = Pick<LayoutPositionedNode, 'id' | 'x' | 'y' | 'width' | 'height'>;
type SideLink = Pick<LayoutRoutedEdge, 'from' | 'to' | 'kind' | 'strength' | 'sections'>;

/**
 * The straight path from one card to another at about the same height with no card between them, or nothing. It keeps off
 * the heights at which side arcs leave (0.45) and enter (0.35) the right edge of the left card.
 */
function directPath(u: CardRect, v: CardRect, cards: readonly CardRect[]): string | undefined {
  const [left, right] = u.x < v.x ? [u, v] : [v, u];
  const leftEnd = left.x + left.width;
  if (right.x - leftEnd < DIRECT_MIN_GAP || Math.abs(left.y - right.y) > left.height / 2) return undefined;
  let y = left.y + left.height * 0.65;
  if (y > right.y + right.height - 10) y = left.y + left.height * 0.2;
  const blocked = cards.some(
    (c) => c !== left && c !== right && c.x < right.x && c.x + c.width > leftEnd && c.y < y && c.y + c.height > y,
  );
  if (blocked) return undefined;
  return u === left ? `M ${leftEnd} ${y} L ${right.x} ${y}` : `M ${right.x} ${y} L ${leftEnd} ${y}`;
}

/**
 * Routes the `forward` and `cycle` arcs: a `forward` link between neighbours goes straight, the rest go to the right of
 * their cards. It depends only on the links and the card places. `right` is the canvas width the side arcs ask for.
 */
function routeSideArcs(links: readonly SideLink[], cards: readonly CardRect[]): { edges: LayoutRoutedEdge[]; right: number } {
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
    const path =
      `M ${from.x} ${from.y} L ${x - r} ${from.y} Q ${x} ${from.y} ${x} ${from.y + down * r} ` +
      `L ${x} ${to.y - down * r} Q ${x} ${to.y} ${x - r} ${to.y} L ${to.x} ${to.y}`;

    return {
      id: `${edge.from}->${edge.to}:${edge.kind}`,
      from: edge.from,
      to: edge.to,
      kind: edge.kind,
      strength: edge.strength,
      sections: edge.sections,
      path,
      labelPos: labelY === undefined ? undefined : { x: x + ARC_LABEL_DX, y: labelY },
      laneX: x,
    };
  });
  let side = 0;
  const edges = links.map((edge, i): LayoutRoutedEdge => {
    const path = straight[i];
    if (path === undefined) return sideEdges[side++];
    const { from, to, kind, strength, sections } = edge;
    return { id: `${from}->${to}:${kind}`, from, to, kind, strength, sections, path };
  });
  const right = Math.max(0, ...arcs.map((arc) => arc.x + (arc.labelY === undefined ? 0 : ARC_LABEL_DX + ARC_LABEL_W) + 8));
  return { edges, right };
}

/** The links between the given tickets, each once: `back` ones run from an earlier ticket to a later one, `arcs` are the rest. */
export function splitLinks(ids: ReadonlySet<string>, links: readonly LayoutTicketEdgeInput[]): { back: CanvasLink[]; arcs: CanvasLink[] } {
  const back: CanvasLink[] = [];
  const arcs: CanvasLink[] = [];
  const seenBack = new Set<string>();
  const seenArc = new Set<string>();

  for (const raw of links) {
    if (raw.from === raw.to || !ids.has(raw.from) || !ids.has(raw.to)) {
      continue;
    }
    const isForward = raw.direction === 'forward' || ticketNumber(raw.from) >= ticketNumber(raw.to);
    const [list, seen] = isForward ? [arcs, seenArc] : [back, seenBack];
    const key = `${raw.from}->${raw.to}`;
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({
      from: raw.from,
      to: raw.to,
      strength: raw.strength,
      direction: raw.direction,
      sections: [...raw.sections],
      mutual: raw.mutual,
      kind: isForward ? (raw.mutual ? 'cycle' : 'forward') : 'tree',
    });
  }
  return { back, arcs };
}

/** The ways along `back` links: the tickets right after one, and whether one of `starts` is `end` or leads to it. */
function waysAlong(back: readonly CanvasLink[]) {
  const targets = new Map<string, string[]>();
  for (const e of back) {
    const list = targets.get(e.from);
    if (list) list.push(e.to);
    else targets.set(e.from, [e.to]);
  }
  const after = (id: string) => targets.get(id) ?? [];
  const leads = (starts: readonly string[], end: string) => {
    const visited = new Set(starts);
    // A set visits also what is added on the way.
    for (const cur of visited) {
      if (cur === end) return true;
      for (const next of after(cur)) visited.add(next);
    }
    return false;
  };
  return { after, leads };
}

/** Tells whether a `back` link only repeats a path through other tickets: such a link is not drawn. */
export function pathRepeatTest(back: readonly CanvasLink[]): (link: CanvasLink) => boolean {
  const { after, leads } = waysAlong(back);
  return ({ from, to }) => leads(after(from).filter((next) => next !== to), to);
}

/** The links between the cards of the picture that have no arrow there. It is read from the picture, not decided anew. */
export function undrawnLinks({ nodes, edges }: TicketLayoutResult, links: readonly LayoutTicketEdgeInput[]): CanvasLink[] {
  const drawn = new Set(edges.map(({ id }) => id));
  const { back, arcs } = splitLinks(new Set(nodes.map((n) => n.id)), links);
  return [...back, ...arcs].filter(({ from, to, kind }) => !drawn.has(`${from}->${to}:${kind}`));
}

/**
 * The links without an arrow of their own, by the arrows that tell about them: for the id of an arrow `X -> Y` every
 * ticket Z, by number, whose link `Z -> Y` is not drawn while a path from Z comes into Y through X. What is drawn is
 * read from the picture, not decided anew.
 */
export function hiddenLinks(layout: TicketLayoutResult, links: readonly LayoutTicketEdgeInput[]): ReadonlyMap<string, string[]> {
  const { leads } = waysAlong(splitLinks(new Set(layout.nodes.map((n) => n.id)), links).back);
  const arrows = layout.edges.filter((edge) => edge.kind === 'tree');
  const hidden = undrawnLinks(layout, links).sort((a, b) => ticketNumber(a.from) - ticketNumber(b.from));
  const byArrow = new Map<string, string[]>();
  for (const { id, from, to } of arrows) {
    const tickets = hidden.filter((link) => link.to === to && leads([link.from], from)).map((link) => link.from);
    if (tickets.length > 0) byArrow.set(id, tickets);
  }
  return byArrow;
}

/**
 * Isolated layered layout engine for a task's ticket graph (zero external dependencies).
 * Replacing the internal implementation with `@dagrejs/dagre` requires edits only in this file.
 */
export function layoutTicketGraph(
  inputNodes: readonly LayoutTicketNodeInput[],
  inputEdges: readonly LayoutTicketEdgeInput[],
  options: LayoutTicketGraphOptions = {},
): TicketLayoutResult {
  const gapX = options.gapX ?? DEFAULT_GAP_X;
  const rankGap = options.rankGap ?? DEFAULT_RANK_GAP;
  const fanThreshold = options.fanWrapThreshold ?? 5;
  const fanCols = options.fanColumns ?? 3;

  if (inputNodes.length === 0) {
    return {
      nodes: [],
      edges: [],
      left: 0,
      top: 0,
      width: CARD_W + PAD_X * 2,
      height: PAD_Y * 2,
      stats: {
        directEdgeCount: 0,
        cycleEdgeCount: 0,
        cycleNodeIds: [],
        wrappedFanCount: 0,
      },
    };
  }

  const nodeIds = new Set(inputNodes.map((n) => n.id));

  // 1. Scope edges to the task's tickets and separate forward arcs from chronological back edges.
  const { back: backEdges, arcs: arcEdges } = splitLinks(nodeIds, inputEdges);

  // 2. Transitive reduction on the back-edge DAG.
  const repeatsPath = pathRepeatTest(backEdges);
  const directBackEdges = backEdges.filter((e) => !repeatsPath(e));

  const cardNodes: InternalNode[] = inputNodes.map((n) => ({
    id: n.id,
    num: ticketNumber(n.id),
    w: CARD_W,
    h: CARD_H,
    x: 0,
    y: 0,
    isDummy: false,
    bary: 0,
  }));

  const byId = new Map<string, InternalNode>(cardNodes.map((n) => [n.id, n]));
  const forwardPairs = new Set(arcEdges.filter((e) => e.kind === 'forward').map((e) => `${e.from} ${e.to}`));
  const linked = (a: string, b: string): boolean => forwardPairs.has(`${a} ${b}`) || forwardPairs.has(`${b} ${a}`);

  // 3. Longest-path rank assignment + slack tightening on the direct DAG.
  const rank = new Map<string, number>();
  const inDeg = new Map<string, number>();
  const outAdj = new Map<string, string[]>();
  const inEdges = new Map<string, CanvasLink[]>();
  for (const n of cardNodes) {
    rank.set(n.id, 0);
    inDeg.set(n.id, 0);
    outAdj.set(n.id, []);
    inEdges.set(n.id, []);
  }
  for (const e of directBackEdges) {
    outAdj.get(e.from)!.push(e.to);
    inEdges.get(e.to)!.push(e);
    inDeg.set(e.to, inDeg.get(e.to)! + 1);
  }

  const queue = cardNodes
    .filter((n) => inDeg.get(n.id) === 0)
    .sort((a, b) => a.num - b.num)
    .map((n) => n.id);
  const topoOrder: string[] = [];
  while (queue.length > 0) {
    const u = queue.shift()!;
    topoOrder.push(u);
    const uRank = rank.get(u)!;
    for (const v of outAdj.get(u)!) {
      if (rank.get(v)! < uRank + 1) rank.set(v, uRank + 1);
      const nextDeg = inDeg.get(v)! - 1;
      inDeg.set(v, nextDeg);
      if (nextDeg === 0) queue.push(v);
    }
  }
  for (let i = topoOrder.length - 1; i >= 0; i--) {
    const u = topoOrder[i];
    const children = outAdj.get(u)!;
    if (children.length > 0 && inEdges.get(u)!.length > 0) {
      const minChildRank = Math.min(...children.map((v) => rank.get(v)!));
      if (rank.get(u)! < minChildRank - 1) rank.set(u, minChildRank - 1);
    }
  }
  const minRank = Math.min(...cardNodes.map((n) => rank.get(n.id)!));
  let maxRank = 0;
  for (const n of cardNodes) {
    const normalized = rank.get(n.id)! - minRank;
    rank.set(n.id, normalized);
    if (normalized > maxRank) maxRank = normalized;
  }

  // 4. Choose primary parent per node.
  const primaryParent = new Map<string, string | null>();
  for (const n of cardNodes) {
    const inc = inEdges.get(n.id)!;
    if (inc.length === 0) {
      primaryParent.set(n.id, null);
      continue;
    }
    inc.sort((a, b) => {
      const sa = a.strength === 'strong' ? 1 : 0;
      const sb = b.strength === 'strong' ? 1 : 0;
      if (sa !== sb) return sb - sa;
      return rank.get(b.from)! - rank.get(a.from)! || ticketNumber(b.from) - ticketNumber(a.from);
    });
    primaryParent.set(n.id, inc[0].from);
  }

  // 5. Insert dummy nodes for multi-rank edges, then run barycenter + adjacent transpose crossing reduction.
  const layerItems: InternalNode[][] = Array.from({ length: maxRank + 1 }, () => []);
  for (const n of cardNodes) layerItems[rank.get(n.id)!].push(n);

  const edgeChains: Array<{ orig: CanvasLink; items: InternalNode[] }> = [];
  const predsOf = new Map<string, InternalNode[]>();
  const succsOf = new Map<string, InternalNode[]>();
  const registerSeg = (a: InternalNode, b: InternalNode) => {
    const ps = predsOf.get(b.id);
    if (ps) ps.push(a);
    else predsOf.set(b.id, [a]);
    const ss = succsOf.get(a.id);
    if (ss) ss.push(b);
    else succsOf.set(a.id, [b]);
  };

  let dummySeq = 0;
  for (const e of directBackEdges) {
    const r1 = rank.get(e.from)!;
    const r2 = rank.get(e.to)!;
    const chain: InternalNode[] = [byId.get(e.from)!];
    for (let r = r1 + 1; r < r2; r++) {
      const dNode: InternalNode = {
        id: `__d${dummySeq++}`,
        num: 900_000 + dummySeq,
        w: DUMMY_W,
        h: 10,
        x: 0,
        y: 0,
        isDummy: true,
        bary: 0,
      };
      layerItems[r].push(dNode);
      chain.push(dNode);
    }
    chain.push(byId.get(e.to)!);
    edgeChains.push({ orig: e, items: chain });
    for (let i = 0; i < chain.length - 1; i++) registerSeg(chain[i], chain[i + 1]);
  }

  // Initial BFS ordering keeps subtrees untangled before sweeps.
  const bfsOrder = new Map<string, number>();
  let bfsSeq = 0;
  const bfsQ = cardNodes.filter((n) => rank.get(n.id) === 0).sort((a, b) => a.num - b.num);
  const bfsSeen = new Set<string>(bfsQ.map((n) => n.id));
  while (bfsQ.length > 0) {
    const cur = bfsQ.shift()!;
    bfsOrder.set(cur.id, bfsSeq++);
    const children = (outAdj.get(cur.id) ?? []).map((id) => byId.get(id)!).sort((a, b) => a.num - b.num);
    for (const ch of children) {
      if (!bfsSeen.has(ch.id)) {
        bfsSeen.add(ch.id);
        bfsQ.push(ch);
      }
    }
  }
  for (const arr of layerItems) {
    arr.sort((a, b) => (bfsOrder.get(a.id) ?? a.num) - (bfsOrder.get(b.id) ?? b.num));
  }

  const layerPos = (arr: readonly InternalNode[]): Map<string, number> => {
    const m = new Map<string, number>();
    arr.forEach((it, idx) => m.set(it.id, idx));
    return m;
  };

  const countCrossings = (upper: readonly InternalNode[], lower: readonly InternalNode[]): number => {
    const uPos = layerPos(upper);
    const lPos = layerPos(lower);
    const segs: Array<[number, number]> = [];
    for (const u of upper) {
      for (const v of succsOf.get(u.id) ?? []) {
        const lv = lPos.get(v.id);
        if (lv !== undefined) segs.push([uPos.get(u.id)!, lv]);
      }
    }
    let cr = 0;
    for (let i = 0; i < segs.length; i++) {
      for (let j = i + 1; j < segs.length; j++) {
        if ((segs[i][0] < segs[j][0] && segs[i][1] > segs[j][1]) || (segs[i][0] > segs[j][0] && segs[i][1] < segs[j][1])) {
          cr++;
        }
      }
    }
    return cr;
  };

  const totalCrossings = (): number => {
    let sum = 0;
    for (let r = 0; r < maxRank; r++) sum += countCrossings(layerItems[r], layerItems[r + 1]);
    return sum;
  };

  let bestOrder = layerItems.map((arr) => [...arr]);
  let bestCross = totalCrossings();

  for (let sweep = 0; sweep < 10; sweep++) {
    if (sweep % 2 === 0) {
      for (let r = 1; r <= maxRank; r++) {
        const prev = layerPos(layerItems[r - 1]);
        layerItems[r].forEach((it, idx) => {
          const ps = predsOf.get(it.id);
          it.bary = ps && ps.length > 0 ? ps.reduce((s, p) => s + (prev.get(p.id) ?? 0), 0) / ps.length : idx;
        });
        layerItems[r].sort((a, b) => a.bary - b.bary || a.num - b.num);
      }
    } else {
      for (let r = maxRank - 1; r >= 0; r--) {
        const next = layerPos(layerItems[r + 1]);
        const curLen = Math.max(1, layerItems[r].length);
        const nextLen = Math.max(1, layerItems[r + 1].length);
        layerItems[r].forEach((it, idx) => {
          const ss = succsOf.get(it.id);
          it.bary = ss && ss.length > 0 ? ss.reduce((s, p) => s + (next.get(p.id) ?? 0), 0) / ss.length : (idx / curLen) * nextLen;
        });
        layerItems[r].sort((a, b) => a.bary - b.bary || a.num - b.num);
      }
    }

    for (let r = 0; r <= maxRank; r++) {
      const arr = layerItems[r];
      let improved = true;
      while (improved) {
        improved = false;
        for (let i = 0; i < arr.length - 1; i++) {
          const before =
            (r > 0 ? countCrossings(layerItems[r - 1], arr) : 0) + (r < maxRank ? countCrossings(arr, layerItems[r + 1]) : 0);
          [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
          const after =
            (r > 0 ? countCrossings(layerItems[r - 1], arr) : 0) + (r < maxRank ? countCrossings(arr, layerItems[r + 1]) : 0);
          if (after < before) improved = true;
          else [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
        }
      }
    }

    const cNow = totalCrossings();
    if (cNow < bestCross) {
      bestCross = cNow;
      bestOrder = layerItems.map((arr) => [...arr]);
    }
  }
  for (let r = 0; r <= maxRank; r++) layerItems[r] = bestOrder[r];

  // 6. Symmetric X assignment without rightward drift.
  for (const arr of layerItems) {
    const totalW = arr.reduce((s, it, idx) => s + it.w + (idx > 0 ? (arr[idx - 1].isDummy || it.isDummy ? DUMMY_GAP : gapX) : 0), 0);
    let curX = -totalW / 2;
    arr.forEach((it, idx) => {
      if (idx > 0) curX += arr[idx - 1].isDummy || it.isDummy ? DUMMY_GAP : gapX;
      it.x = curX;
      curX += it.w;
    });
  }

  const packSymmetric = (arr: InternalNode[]) => {
    if (arr.length <= 1) return;
    const mid = Math.floor(arr.length / 2);
    for (let i = mid; i < arr.length - 1; i++) {
      const g = arr[i].isDummy || arr[i + 1].isDummy ? DUMMY_GAP : gapX;
      if (arr[i + 1].x < arr[i].x + arr[i].w + g) arr[i + 1].x = arr[i].x + arr[i].w + g;
    }
    for (let i = mid; i > 0; i--) {
      const g = arr[i - 1].isDummy || arr[i].isDummy ? DUMMY_GAP : gapX;
      if (arr[i - 1].x + arr[i - 1].w + g > arr[i].x) arr[i - 1].x = arr[i].x - g - arr[i - 1].w;
    }
    for (let i = 0; i < arr.length - 1; i++) {
      const g = arr[i].isDummy || arr[i + 1].isDummy ? DUMMY_GAP : gapX;
      if (arr[i + 1].x < arr[i].x + arr[i].w + g) arr[i + 1].x = arr[i].x + arr[i].w + g;
    }
  };

  const relaxLayer = (arr: InternalNode[], neighbors: Map<string, InternalNode[]>) => {
    for (const it of arr) {
      const ns = neighbors.get(it.id);
      if (!ns || ns.length === 0) continue;
      const target = ns.reduce((s, n) => s + (n.x + n.w / 2), 0) / ns.length;
      it.x = it.x * 0.2 + (target - it.w / 2) * 0.8;
    }
    packSymmetric(arr);
  };

  for (let pass = 0; pass < 6; pass++) {
    for (let r = 1; r <= maxRank; r++) relaxLayer(layerItems[r], predsOf);
    for (let r = maxRank - 1; r >= 0; r--) relaxLayer(layerItems[r], succsOf);
  }

  // 7. Detect wide fans (>=5 single-parent children on one layer) and pack them into 3 columns.
  const fanGroups: FanGroup[] = [];
  const wrappedInfo = new Map<string, { fg: FanGroup; row: number; col: number }>();

  const tryRegisterFan = (parentId: string, targetRank: number, candidates: InternalNode[]) => {
    const eligible = candidates.filter((c) => (outAdj.get(c.id)?.length ?? 0) <= 1);
    if (eligible.length < fanThreshold) return;
    // Place leaves (0 outgoing) on upper rows and continuing nodes on the bottom row.
    eligible.sort((a, b) => (outAdj.get(a.id)?.length ?? 0) - (outAdj.get(b.id)?.length ?? 0) || a.num - b.num);
    const cols = Math.min(fanCols, eligible.length);
    const colCardW = Math.max(CARD_W, ...eligible.map((k) => k.w));
    // A column gap with a `forward` pair in any row is widened for all rows, to keep the columns straight.
    const colGaps = Array.from({ length: cols - 1 }, (_, col) =>
      eligible.some((k, i) => i % cols === col && i + 1 < eligible.length && linked(k.id, eligible[i + 1].id))
        ? DIRECT_GAP
        : FAN_GAP_X,
    );
    const gridW = cols * colCardW + colGaps.reduce((s, g) => s + g, 0);
    const rowCount = Math.ceil(eligible.length / cols);
    const rowHeights: number[] = [];
    const rowOffsets: number[] = [];
    let accY = 0;
    for (let row = 0; row < rowCount; row++) {
      const slice = eligible.slice(row * cols, (row + 1) * cols);
      const rh = Math.max(...slice.map((k) => k.h));
      rowHeights.push(rh);
      rowOffsets.push(accY);
      accY += rh + (row < rowCount - 1 ? FAN_GAP_Y : 0);
    }
    const fg: FanGroup = {
      parentId,
      rank: targetRank,
      kids: eligible,
      cols,
      colCardW,
      colGaps,
      gridW,
      gridStartX: 0,
      extraRightW: 0,
      rowHeights,
      rowOffsets,
      totalHeight: accY,
      gutterX: 0,
    };
    fanGroups.push(fg);
    eligible.forEach((k, idx) => wrappedInfo.set(k.id, { fg, row: Math.floor(idx / cols), col: idx % cols }));
  };

  // Per-parent ticket fans.
  for (const parent of cardNodes) {
    const targetRank = rank.get(parent.id)! + 1;
    const singleParentKids = (outAdj.get(parent.id) ?? [])
      .map((id) => byId.get(id)!)
      .filter((c) => rank.get(c.id) === targetRank && inEdges.get(c.id)!.length === 1);
    tryRegisterFan(parent.id, targetRank, singleParentKids);
  }

  // Assign vertical inter-column bypass lanes for wrapped fan nodes blocked by another card directly below them.
  const bypassLaneRelX = new Map<string, number>();
  for (const fg of fanGroups) {
    const maxRowInCol = new Map<number, number>();
    const colBlocked = new Map<number, Array<{ node: InternalNode; row: number }>>();
    for (const k of fg.kids) {
      const info = wrappedInfo.get(k.id)!;
      const prevMax = maxRowInCol.get(info.col) ?? -1;
      if (info.row > prevMax) maxRowInCol.set(info.col, info.row);
    }
    for (const k of fg.kids) {
      const info = wrappedInfo.get(k.id)!;
      const maxR = maxRowInCol.get(info.col) ?? info.row;
      if (info.row < maxR && (outAdj.get(k.id)?.length ?? 0) > 0) {
        const list = colBlocked.get(info.col) ?? [];
        list.push({ node: k, row: info.row });
        colBlocked.set(info.col, list);
      }
    }
    for (const [col, list] of colBlocked) {
      // Bottom-most blocked row takes the leftmost lane inside the gap so downward exits never cross.
      list.sort((a, b) => b.row - a.row);
      const colRight = colLeft(fg, col) + fg.colCardW;
      const gapMid = colRight + (fg.colGaps[col] ?? FAN_GAP_X) / 2;
      const count = list.length;
      const step = count <= 1 ? 0 : Math.min(5, 12 / (count - 1));
      list.forEach((entry, idx) => {
        const relX = gapMid - ((count - 1) * step) / 2 + idx * step;
        bypassLaneRelX.set(entry.node.id, relX);
        if (col === fg.cols - 1) {
          fg.extraRightW = Math.max(fg.extraRightW, relX - fg.gridW + 6);
        }
      });
    }
  }

  const getExitAnchorX = (node: InternalNode): number => {
    const relLane = bypassLaneRelX.get(node.id);
    if (relLane !== undefined) {
      const info = wrappedInfo.get(node.id);
      if (info) return info.fg.gridStartX + relLane;
    }
    return node.x + node.w / 2;
  };

  // Re-pack layers starting from the earliest wrapped fan and propagate actual post-wrap X coordinates downward.
  if (fanGroups.length > 0) {
    const firstFanRank = Math.min(...fanGroups.map((fg) => fg.rank));
    for (let r = firstFanRank; r <= maxRank; r++) {
      const oldIdx = new Map<string, number>(layerItems[r].map((it, idx) => [it.id, idx]));
      const desiredCenterOf = (it: InternalNode): number => {
        // Fans sit one rank below their parent, so `r` is at least 1 here.
        const ps = predsOf.get(it.id);
        if (ps && ps.length > 0) {
          return ps.reduce((s, p) => s + getExitAnchorX(p), 0) / ps.length;
        }
        return it.x + it.w / 2;
      };

      const fansHere = fanGroups.filter((fg) => fg.rank === r);
      if (fansHere.length === 0) {
        const arr = layerItems[r];
        const centerMap = new Map<string, number>(arr.map((it) => [it.id, desiredCenterOf(it)]));
        arr.sort((a, b) => centerMap.get(a.id)! - centerMap.get(b.id)! || oldIdx.get(a.id)! - oldIdx.get(b.id)!);
        const packBlocks: PackBlock[] = arr.map((it, i) => ({
          desiredX: centerMap.get(it.id)! - it.w / 2,
          width: it.w,
          gapAfter: i < arr.length - 1 ? (arr[i].isDummy || arr[i + 1].isDummy ? DUMMY_GAP : gapX) : 0,
        }));
        const xs = packOptimalX(packBlocks);
        arr.forEach((it, i) => {
          it.x = xs[i];
        });
        continue;
      }

      type LayerBlock =
        | { kind: 'single'; item: InternalNode; desiredX: number; desiredCenter: number; width: number; isDummy: boolean; orderKey: number }
        | { kind: 'fan'; fg: FanGroup; desiredX: number; desiredCenter: number; width: number; isDummy: boolean; orderKey: number };

      const blocks: LayerBlock[] = [];
      for (const it of layerItems[r]) {
        if (wrappedInfo.has(it.id)) continue;
        const dc = desiredCenterOf(it);
        blocks.push({
          kind: 'single',
          item: it,
          desiredX: dc - it.w / 2,
          desiredCenter: dc,
          width: it.w,
          isDummy: it.isDummy,
          orderKey: oldIdx.get(it.id)!,
        });
      }
      for (const fg of fansHere) {
        const anchorCenter = getExitAnchorX(byId.get(fg.parentId)!);
        const orderKey = Math.min(...fg.kids.map((k) => oldIdx.get(k.id) ?? 0));
        blocks.push({
          kind: 'fan',
          fg,
          desiredX: anchorCenter - fg.gridW / 2 - FAN_GUTTER,
          desiredCenter: anchorCenter,
          width: fg.gridW + FAN_GUTTER + fg.extraRightW,
          isDummy: false,
          orderKey,
        });
      }

      blocks.sort((a, b) => a.desiredCenter - b.desiredCenter || a.orderKey - b.orderKey);
      const packBlocks: PackBlock[] = blocks.map((b, i) => ({
        desiredX: b.desiredX,
        width: b.width,
        gapAfter: i < blocks.length - 1 ? (blocks[i].isDummy || blocks[i + 1].isDummy ? DUMMY_GAP : gapX) : 0,
      }));
      const xs = packOptimalX(packBlocks);

      blocks.forEach((block, i) => {
        if (block.kind === 'single') {
          block.item.x = xs[i];
        } else {
          block.fg.gutterX = xs[i] + 4;
          block.fg.gridStartX = xs[i] + FAN_GUTTER;
          block.fg.kids.forEach((k, idx) => {
            const col = idx % block.fg.cols;
            k.x = block.fg.gridStartX + colLeft(block.fg, col) + (block.fg.colCardW - k.w) / 2;
          });
        }
      });
    }
  }

  // Two cards with a `forward` link standing side by side, with only vertical lines between, are put `DIRECT_GAP` apart.
  // Only their row is spread, with the lines passing through it, half to each side; the other rows stay.
  for (let r = 0; r <= maxRank; r++) {
    // A block is a card, a point of a long line or a whole wrapped fan; `first` and `last` are its outer cards by fan row.
    const blocks = [
      ...layerItems[r]
        .filter((it) => !wrappedInfo.has(it.id))
        .map((it) => {
          const cards = it.isDummy ? [] : [it];
          return { x: it.x, first: cards, last: cards, move: (d: number) => void (it.x += d) };
        }),
      ...fanGroups
        .filter((fg) => fg.rank === r)
        .map((fg) => {
          const first = fg.kids.filter((_, i) => i % fg.cols === 0);
          return {
            x: fg.gridStartX,
            first,
            last: first.map((_, row) => fg.kids[Math.min((row + 1) * fg.cols, fg.kids.length) - 1]),
            move: (d: number) => {
              fg.gridStartX += d;
              fg.gutterX += d;
              for (const k of fg.kids) k.x += d;
            },
          };
        }),
    ].sort((a, b) => a.x - b.x);
    let spread = 0;
    let before: InternalNode[] = [];
    for (const block of blocks) {
      block.move(spread);
      const missing = Math.max(
        0,
        ...before.map((left, row) => {
          const right = block.first[row];
          return right && linked(left.id, right.id) ? DIRECT_GAP - (right.x - left.x - left.w) : 0;
        }),
      );
      block.move(missing);
      spread += missing;
      if (block.last.length > 0) before = block.last;
    }
    if (spread > 0) for (const block of blocks) block.move(-spread / 2);
  }

  // Normalize X across all items and fan gutters.
  const allItems = layerItems.flat();
  const minX = Math.min(...allItems.map((it) => it.x), ...fanGroups.map((fg) => fg.gutterX));
  const shiftX = PAD_X - minX;
  for (const it of allItems) it.x += shiftX;
  for (const fg of fanGroups) {
    fg.gutterX += shiftX;
    fg.gridStartX += shiftX;
  }

  // 8. Compute Y per layer (respecting multi-row wrapped fan heights).
  const layerY: number[] = [];
  const layerMaxH: number[] = [];
  for (let r = 0; r <= maxRank; r++) {
    const real = layerItems[r].filter((it) => !it.isDummy);
    let maxH = real.length > 0 ? Math.max(...real.map((n) => n.h)) : 40;
    for (const fg of fanGroups) {
      if (fg.rank === r) maxH = Math.max(maxH, fg.totalHeight);
    }
    layerMaxH[r] = maxH;
    layerY[r] = r === 0 ? PAD_Y : layerY[r - 1] + layerMaxH[r - 1] + rankGap;
  }

  for (let r = 0; r <= maxRank; r++) {
    for (const it of layerItems[r]) {
      const wrapped = wrappedInfo.get(it.id);
      if (wrapped) {
        it.y = layerY[r] + wrapped.fg.rowOffsets[wrapped.row];
      } else {
        it.y = it.isDummy ? layerY[r] + layerMaxH[r] * 0.5 : layerY[r];
      }
    }
  }

  // 9. Route edges cleanly (comb/bus-bar for wrapped fan rows >= 1, bypass lanes for blocked upper fan nodes, cubic Beziers for standard/dummy chains, arcs to the right of their cards).
  const routedEdges: LayoutRoutedEdge[] = [];
  for (const ch of edgeChains) {
    const e = ch.orig;
    const dstWrap = wrappedInfo.get(e.to);
    const srcWrap = wrappedInfo.get(e.from);
    const srcRelLane = bypassLaneRelX.get(e.from);

    let fanExit: { x: number; belowFanY: number; prefix: string } | null = null;
    if (srcWrap) {
      const parent = byId.get(e.from)!;
      const px = parent.x + parent.w / 2;
      const py = parent.y + parent.h;
      const belowFanY = layerY[srcWrap.fg.rank] + srcWrap.fg.totalHeight + 12;
      if (srcRelLane !== undefined) {
        const laneX = srcWrap.fg.gridStartX + srcRelLane;
        const rowEndY = layerY[srcWrap.fg.rank] + srcWrap.fg.rowOffsets[srcWrap.row] + srcWrap.fg.rowHeights[srcWrap.row];
        const exitY = rowEndY + 6;
        fanExit = {
          x: laneX,
          belowFanY,
          prefix: `M ${px} ${py} L ${px} ${exitY} L ${laneX} ${exitY}`,
        };
      } else {
        fanExit = {
          x: px,
          belowFanY,
          prefix: `M ${px} ${py}`,
        };
      }
    }

    if (dstWrap && dstWrap.fg.parentId === e.from) {
      const parent = byId.get(e.from)!;
      const child = byId.get(e.to)!;
      const px = parent.x + parent.w / 2;
      const py = parent.y + parent.h;
      const cx = child.x + child.w / 2;
      const cy = child.y;
      const topBusY = layerY[dstWrap.fg.rank] - 20;
      const startPrefix = fanExit ? `${fanExit.prefix} L ${fanExit.x} ${topBusY}` : `M ${px} ${py} L ${px} ${topBusY}`;

      let path: string;
      if (dstWrap.row === 0) {
        path = `${startPrefix} L ${cx} ${topBusY} L ${cx} ${cy}`;
      } else {
        const rowBusY = cy - FAN_GAP_Y / 2;
        const gx = dstWrap.fg.gutterX;
        path = `${startPrefix} L ${gx} ${topBusY} L ${gx} ${rowBusY} L ${cx} ${rowBusY} L ${cx} ${cy}`;
      }
      routedEdges.push({
        id: `${e.from}->${e.to}:${e.kind}`,
        from: e.from,
        to: e.to,
        kind: e.kind,
        strength: e.strength,
        sections: e.sections,
        path,
      });
      continue;
    }

    const pts = ch.items.map((it, idx) => {
      if (idx === 0) return { x: it.x + it.w / 2, y: it.y + it.h };
      if (idx === ch.items.length - 1) return { x: it.x + it.w / 2, y: it.y };
      return { x: it.x + it.w / 2, y: it.y };
    });
    let d: string;
    let startIdx = 0;
    if (fanExit) {
      const b = pts[1];
      const dy = Math.max(16, (b.y - fanExit.belowFanY) * 0.52);
      d = `${fanExit.prefix} L ${fanExit.x} ${fanExit.belowFanY} C ${fanExit.x} ${fanExit.belowFanY + dy}, ${b.x} ${b.y - dy}, ${b.x} ${b.y}`;
      startIdx = 1;
    } else {
      d = `M ${pts[0].x} ${pts[0].y}`;
    }
    for (let i = startIdx; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dy = Math.max(20, (b.y - a.y) * 0.52);
      d += ` C ${a.x} ${a.y + dy}, ${b.x} ${b.y - dy}, ${b.x} ${b.y}`;
    }
    routedEdges.push({
      id: `${e.from}->${e.to}:${e.kind}`,
      from: e.from,
      to: e.to,
      kind: e.kind,
      strength: e.strength,
      sections: e.sections,
      path: d,
    });
  }

  const cycleNodeSet = new Set<string>();
  for (const edge of arcEdges) {
    if (edge.mutual) {
      cycleNodeSet.add(edge.from);
      cycleNodeSet.add(edge.to);
    }
  }
  const arcs = routeSideArcs(
    arcEdges,
    cardNodes.map((n) => ({ id: n.id, x: n.x, y: n.y, width: n.w, height: n.h })),
  );
  routedEdges.push(...arcs.edges);

  // 10. Finalize nodes and bounding box.
  const positionedNodes: LayoutPositionedNode[] = cardNodes.map((n) => {
    return {
      id: n.id,
      x: n.x,
      y: n.y,
      width: n.w,
      height: n.h,
      rank: rank.get(n.id)!,
      primaryParentId: primaryParent.get(n.id) ?? null,
      hasCycle: cycleNodeSet.has(n.id),
    };
  });

  const maxY = Math.max(...positionedNodes.map((n) => n.y + n.height));
  const width = Math.max(
    ...cardNodes.map((n) => n.x + n.w + PAD_X),
    ...fanGroups.map((fg) => fg.gridStartX + fg.gridW + fg.extraRightW + PAD_X),
    arcs.right,
  );
  const height = maxY + PAD_Y;

  return {
    nodes: positionedNodes,
    edges: routedEdges,
    left: 0,
    top: 0,
    width,
    height,
    stats: {
      directEdgeCount: directBackEdges.length,
      cycleEdgeCount: arcEdges.filter((edge) => edge.mutual).length,
      cycleNodeIds: [...cycleNodeSet].sort((a, b) => ticketNumber(a) - ticketNumber(b)),
      wrappedFanCount: fanGroups.length,
    },
  };
}

/** How far the owner has dragged a card from the place the layout gave it. */
export interface CardOffset {
  dx: number;
  dy: number;
}

export type CardOffsets = ReadonlyMap<string, CardOffset>;

const SHIFT_EPSILON = 0.01;

/** The owner has dragged the card away from its place, and it is not back there. */
export function isShifted(offsets: CardOffsets, id: string): boolean {
  const offset = offsets.get(id);
  return offset !== undefined && (Math.abs(offset.dx) >= SHIFT_EPSILON || Math.abs(offset.dy) >= SHIFT_EPSILON);
}

/** All numbers of the paths built here are `x y` pairs. */
export function translatePath(path: string, { dx, dy }: CardOffset): string {
  return path.replace(/(-?[\d.e+-]+) (-?[\d.e+-]+)/g, (_, x, y) => `${Number(x) + dx} ${Number(y) + dy}`);
}

/** The same layout at another place of the canvas. */
export function moveLayout(layout: TicketLayoutResult, { x: dx, y: dy }: { x: number; y: number }): TicketLayoutResult {
  return {
    ...layout,
    nodes: layout.nodes.map((n) => ({ ...n, x: n.x + dx, y: n.y + dy })),
    edges: layout.edges.map((edge) => ({
      ...edge,
      path: translatePath(edge.path, { dx, dy }),
      labelPos: edge.labelPos && { x: edge.labelPos.x + dx, y: edge.labelPos.y + dy },
      laneX: edge.laneX === undefined ? undefined : edge.laneX + dx,
    })),
    left: layout.left + dx,
    top: layout.top + dy,
  };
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
      return { ...edge, path: translatePath(edge.path, a) };
    }
    const path = linkCurve(byId.get(edge.from)!, byId.get(edge.to)!);
    heights.push(...curveHeights(path));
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

/** A curve from the bottom of one card to the top of another. */
export function linkCurve(u: LayoutPositionedNode, v: LayoutPositionedNode): string {
  const x1 = u.x + u.width / 2;
  const y1 = u.y + u.height;
  const x2 = v.x + v.width / 2;
  const y2 = v.y;
  const bend = Math.max(40, Math.abs(y2 - y1) * 0.52);
  return `M ${x1} ${y1} C ${x1} ${y1 + bend}, ${x2} ${y2 - bend}, ${x2} ${y2}`;
}

/** The straight piece a line needs before its tip: a little more than the widest arrow is long. */
export const TIP = 15;
/** A line that keeps this near to the direction of its tip, as far back as the tip reaches, comes straight into it. */
const TIP_STRAY = 1;
/** How high a line may rise to come down into its card, and what share of the way across it takes for that. */
const LOOP = 110;
const LOOP_SHARE = 0.25;

const PAIR = String.raw`(-?[\d.e+-]+) (-?[\d.e+-]+)`;
/** A path that ends with a curve, and one that ends with a rounded corner and a straight piece. */
const LAST_CURVE = new RegExp(`^(.*) C ${PAIR}, ${PAIR}, ${PAIR}$`);
const LAST_CORNER = new RegExp(`^M ${PAIR} L ${PAIR} Q ${PAIR}, ${PAIR} L ${PAIR}$`);

/**
 * The same way with a straight piece before the tip, in the direction the tip points. A curve that leans at the tip ends
 * sooner and, on its way down or up into a card, may take a wider loop, up to `loop`, the farther aside it comes from.
 * A corner too near to the end is rounded less.
 */
function straightTip(path: string, loop: number): string {
  const corner = path.match(LAST_CORNER);
  if (corner) {
    const [ax, ay, nx, ny, bx, by, cx, cy, x, y] = corner.slice(1).map(Number);
    const tail = Math.hypot(x - cx, y - cy);
    const r = Math.hypot(x - bx, y - by) - TIP;
    if (tail >= TIP - 3 || r <= 0) return path;
    const at = (px: number, py: number) => {
      const k = r / Math.hypot(px - bx, py - by);
      return `${bx + (px - bx) * k} ${by + (py - by) * k}`;
    };
    return `M ${ax} ${ay} L ${at(nx, ny)} Q ${bx} ${by}, ${at(cx, cy)} L ${x} ${y}`;
  }
  const curve = path.match(LAST_CURVE);
  if (!curve) return path;
  const prefix = curve[1];
  const [c1x, c1y, c2x, c2y, x, y] = curve.slice(2).map(Number);
  const [x0, y0] = prefix.match(/-?[\d.]+(?:e[+-]?\d+)?/g)!.slice(-2).map(Number);
  const handle = Math.hypot(x - c2x, y - c2y);
  const [dx, dy] = [(x - c2x) / handle, (y - c2y) / handle];
  // How far the curve is from the line of its tip where the tip ends.
  let stray = Infinity;
  for (let i = 99; i >= 0; i--) {
    const t = i / 100;
    const s = 1 - t;
    const [a, b, c, e] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
    const px = a * x0 + b * c1x + c * c2x + e * x - x;
    const py = a * y0 + b * c1y + c * c2y + e * y - y;
    if (-(px * dx + py * dy) < TIP) continue;
    stray = Math.abs(px * dy - py * dx);
    break;
  }
  if (stray <= TIP_STRAY) return path;
  const upright = Math.abs(dy) > Math.abs(dx);
  const reach = upright ? Math.max(handle, Math.min(loop, Math.abs(x - x0) * LOOP_SHARE)) : Math.max(handle - TIP, TIP);
  const [fx, fy] = [x - dx * TIP, y - dy * TIP];
  return `${prefix} C ${c1x} ${c1y}, ${fx - dx * reach} ${fy - dy * reach}, ${fx} ${fy} L ${x} ${y}`;
}

/**
 * The layout with the tips of its arrows set straight; the layout itself when all of them are so already. Only a dragged
 * line takes a wider loop: a routed one was led past the cards, and the loop would take it under them.
 */
export function straightTips(layout: TicketLayoutResult): TicketLayoutResult {
  let top = layout.top;
  let changed = false;
  const edges = layout.edges.map((edge) => {
    if (edge.kind === 'folder') return edge;
    const path = straightTip(edge.path, edge.bent ? LOOP : 0);
    if (path === edge.path) return edge;
    changed = true;
    // A wider loop may rise over the top of the canvas.
    top = Math.min(top, ...pathPoints(path).filter((_, i) => i % 2 === 1).map((y) => y - PAD_Y));
    return { ...edge, path };
  });
  return changed ? { ...layout, edges, top, height: layout.height + layout.top - top } : layout;
}

/** Heights along a curve of `linkCurve`: one that leads to a card above first dips below its start. */
function curveHeights(path: string): number[] {
  const [, y1, , c1, , c2, , y2] = path.match(/-?[\d.e+-]+/g)!.map(Number);
  return Array.from({ length: 21 }, (_, i) => {
    const t = i / 20;
    const u = 1 - t;
    return u * u * u * y1 + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t * t * t * y2;
  });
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
