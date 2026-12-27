import type { LinkDirection, LinkStrength, TicketLink, TicketState } from '../model';

export interface LayoutTicketNodeInput {
  id: string;
  state: TicketState;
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
  showTransitive?: boolean;
  collapsedBranchRoots?: ReadonlySet<string>;
}

export type LayoutEdgeKind = 'tree' | 'cycle' | 'forward' | 'transitive';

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
  collapsibleDoneCount: number;
  collapsedCount: number;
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
}

export interface TicketLayoutStats {
  directEdgeCount: number;
  cycleEdgeCount: number;
  transitiveEdgeCount: number;
  cycleNodeIds: string[];
  wrappedFanCount: number;
}

export interface TicketLayoutResult {
  nodes: LayoutPositionedNode[];
  edges: LayoutRoutedEdge[];
  width: number;
  height: number;
  stats: TicketLayoutStats;
}

interface InternalNode {
  id: string;
  num: number;
  state: TicketState;
  w: number;
  h: number;
  x: number;
  y: number;
  isDummy: boolean;
  bary: number;
}

interface InternalEdge {
  from: string;
  to: string;
  strength: LinkStrength;
  direction: LinkDirection;
  sections: string[];
  transitive: boolean;
  mutual: boolean;
  kind: LayoutEdgeKind;
}

interface FanGroup {
  parentId: string;
  rank: number;
  kids: InternalNode[];
  cols: number;
  colCardW: number;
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
const CARD_W = 220;
const CARD_H = 132;
const DEFAULT_GAP_X = 24;
const DEFAULT_RANK_GAP = 54;
const FAN_GAP_X = 20;
const FAN_GAP_Y = 26;
const FAN_GUTTER = 18;
const DUMMY_W = 16;
const DUMMY_GAP = 14;
const PAD_X = 34;
const PAD_Y = 24;
/** The room an arc takes: its vertical run and, for a `cycle` arc, its label to the right of it. */
const ARC_CARD_GAP = 22;
const ARC_LINE_GAP = 12;
const ARC_CLEAR = 4;
const ARC_LABEL_DX = 5;
const ARC_LABEL_W = 84;
const ARC_LABEL_HALF_H = 7;
const ARC_RADIUS = 12;

export function ticketNumber(id: string): number {
  const digits = Number.parseInt(id.slice(1), 10);
  return Number.isNaN(digits) ? 0 : digits;
}

/** Deterministic structural key for caching layout across 5-second auto-refreshes without node jumps. */
export function computeLayoutStructuralKey(
  nodes: readonly LayoutTicketNodeInput[],
  links: readonly TicketLink[],
  options: Pick<LayoutTicketGraphOptions, 'showTransitive' | 'collapsedBranchRoots'> = {},
): string {
  const nodeIds = new Set(nodes.map((n) => n.id));
  const nodePart = [...nodes]
    .sort((a, b) => ticketNumber(a.id) - ticketNumber(b.id) || a.id.localeCompare(b.id))
    .map((n) => `${n.id}:${n.state === 'DONE' ? 'D' : 'O'}`)
    .join(',');
  const edgePart = links
    .filter((l) => l.from !== l.to && nodeIds.has(l.from) && nodeIds.has(l.to))
    .map((l) => `${l.from}>${l.to}:${l.strength[0]}:${l.direction[0]}${l.mutual ? 'm' : ''}`)
    .sort()
    .join(',');
  const collapsedPart = options.collapsedBranchRoots ? [...options.collapsedBranchRoots].sort().join(',') : '';
  return `${nodePart}|${edgePart}|${options.showTransitive ? 'T' : 'F'}|${collapsedPart}`;
}

type CardRect = Pick<LayoutPositionedNode, 'id' | 'x' | 'y' | 'width' | 'height'>;
type SideLink = Pick<LayoutRoutedEdge, 'from' | 'to' | 'kind' | 'strength' | 'sections'>;

/**
 * Routes the `forward` and `cycle` arcs to the right of their cards; it depends only on the links and the card places.
 * `right` is the canvas width the arcs ask for.
 */
function routeSideArcs(links: readonly SideLink[], cards: readonly CardRect[]): { edges: LayoutRoutedEdge[]; right: number } {
  const byId = new Map<string, CardRect>(cards.map((c) => [c.id, c]));
  const arcs = links.map((edge) => {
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

  const edges = arcs.map(({ edge, from, to, top, bottom, x, labelY }): LayoutRoutedEdge => {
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
  const right = Math.max(0, ...arcs.map((arc) => arc.x + (arc.labelY === undefined ? 0 : ARC_LABEL_DX + ARC_LABEL_W) + 8));
  return { edges, right };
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
  const showTransitive = options.showTransitive ?? false;
  const collapsedRoots = options.collapsedBranchRoots ?? new Set<string>();

  if (inputNodes.length === 0) {
    return {
      nodes: [],
      edges: [],
      width: CARD_W + PAD_X * 2,
      height: PAD_Y * 2,
      stats: {
        directEdgeCount: 0,
        cycleEdgeCount: 0,
        transitiveEdgeCount: 0,
        cycleNodeIds: [],
        wrappedFanCount: 0,
      },
    };
  }

  const allNodeMap = new Map<string, LayoutTicketNodeInput>();
  for (const n of inputNodes) {
    allNodeMap.set(n.id, n);
  }

  // 1. Scope edges to the task's tickets and separate forward arcs from chronological back edges.
  const backEdges: InternalEdge[] = [];
  const arcEdges: InternalEdge[] = [];
  const seenBack = new Set<string>();
  const seenArc = new Set<string>();

  for (const raw of inputEdges) {
    if (raw.from === raw.to || !allNodeMap.has(raw.from) || !allNodeMap.has(raw.to)) {
      continue;
    }
    const isForward = raw.direction === 'forward' || ticketNumber(raw.from) >= ticketNumber(raw.to);
    const key = `${raw.from}->${raw.to}`;
    if (isForward) {
      if (!seenArc.has(key)) {
        seenArc.add(key);
        arcEdges.push({
          from: raw.from,
          to: raw.to,
          strength: raw.strength,
          direction: raw.direction,
          sections: [...raw.sections],
          transitive: false,
          mutual: raw.mutual,
          kind: raw.mutual ? 'cycle' : 'forward',
        });
      }
    } else if (!seenBack.has(key)) {
      seenBack.add(key);
      backEdges.push({
        from: raw.from,
        to: raw.to,
        strength: raw.strength,
        direction: raw.direction,
        sections: [...raw.sections],
        transitive: false,
        mutual: raw.mutual,
        kind: 'tree',
      });
    }
  }

  // 2. Transitive reduction on the back-edge DAG.
  const rawAdj = new Map<string, string[]>();
  for (const n of inputNodes) rawAdj.set(n.id, []);
  for (const e of backEdges) rawAdj.get(e.from)!.push(e.to);

  const canReachViaOther = (start: string, target: string): boolean => {
    const stack: string[] = [];
    const visited = new Set<string>();
    for (const next of rawAdj.get(start) ?? []) {
      if (next !== target) {
        stack.push(next);
        visited.add(next);
      }
    }
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (cur === target) return true;
      for (const next of rawAdj.get(cur) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          stack.push(next);
        }
      }
    }
    return false;
  };

  let transitiveEdgeCount = 0;
  for (const e of backEdges) {
    if (canReachViaOther(e.from, e.to)) {
      e.transitive = true;
      e.kind = 'transitive';
      transitiveEdgeCount++;
    }
  }
  const directBackEdges = backEdges.filter((e) => !e.transitive);

  // 3. Compute exclusively-owned, self-contained DONE subtrees for manual collapsing (never auto-collapsed).
  const fullDirectParents = new Map<string, string[]>();
  const fullDirectChildren = new Map<string, string[]>();
  for (const n of inputNodes) {
    fullDirectParents.set(n.id, []);
    fullDirectChildren.set(n.id, []);
  }
  for (const e of directBackEdges) {
    fullDirectParents.get(e.to)!.push(e.from);
    fullDirectChildren.get(e.from)!.push(e.to);
  }

  const collapsibleMap = new Map<string, Set<string>>();
  for (const root of inputNodes) {
    const owned = new Set<string>([root.id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const candidate of inputNodes) {
        if (owned.has(candidate.id)) continue;
        const parents = fullDirectParents.get(candidate.id)!;
        if (parents.length > 0 && parents.every((p) => owned.has(p))) {
          owned.add(candidate.id);
          grew = true;
        }
      }
    }
    owned.delete(root.id);
    if (
      owned.size > 0 &&
      [...owned].every(
        (id) =>
          allNodeMap.get(id)?.state === 'DONE' &&
          (fullDirectChildren.get(id) ?? []).every((child) => owned.has(child)),
      )
    ) {
      collapsibleMap.set(root.id, owned);
    }
  }

  const hiddenIds = new Set<string>();
  const collapsedCountByRoot = new Map<string, number>();
  for (const rootId of collapsedRoots) {
    const sub = collapsibleMap.get(rootId);
    if (sub && sub.size > 0) {
      collapsedCountByRoot.set(rootId, sub.size);
      for (const id of sub) hiddenIds.add(id);
    }
  }

  // Filter visible nodes and edges.
  const visibleNodes: InternalNode[] = inputNodes
    .filter((n) => !hiddenIds.has(n.id))
    .map((n) => ({
      id: n.id,
      num: ticketNumber(n.id),
      state: n.state,
      w: CARD_W,
      h: CARD_H,
      x: 0,
      y: 0,
      isDummy: false,
      bary: 0,
    }));

  const byId = new Map<string, InternalNode>(visibleNodes.map((n) => [n.id, n]));
  const visibleDirect = directBackEdges.filter((e) => byId.has(e.from) && byId.has(e.to));
  const visibleTransitive = showTransitive ? backEdges.filter((e) => e.transitive && byId.has(e.from) && byId.has(e.to)) : [];
  const visibleArcs = arcEdges.filter((e) => byId.has(e.from) && byId.has(e.to));

  // 4. Longest-path rank assignment + slack tightening on visible direct DAG.
  const rank = new Map<string, number>();
  const inDeg = new Map<string, number>();
  const outAdj = new Map<string, string[]>();
  const inEdges = new Map<string, InternalEdge[]>();
  for (const n of visibleNodes) {
    rank.set(n.id, 0);
    inDeg.set(n.id, 0);
    outAdj.set(n.id, []);
    inEdges.set(n.id, []);
  }
  for (const e of visibleDirect) {
    outAdj.get(e.from)!.push(e.to);
    inEdges.get(e.to)!.push(e);
    inDeg.set(e.to, inDeg.get(e.to)! + 1);
  }

  const queue = visibleNodes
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
  const minRank = Math.min(...visibleNodes.map((n) => rank.get(n.id)!));
  let maxRank = 0;
  for (const n of visibleNodes) {
    const normalized = rank.get(n.id)! - minRank;
    rank.set(n.id, normalized);
    if (normalized > maxRank) maxRank = normalized;
  }

  // 5. Choose primary parent per node.
  const primaryParent = new Map<string, string | null>();
  for (const n of visibleNodes) {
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

  // 6. Insert dummy nodes for multi-rank edges, then run barycenter + adjacent transpose crossing reduction.
  const layerItems: InternalNode[][] = Array.from({ length: maxRank + 1 }, () => []);
  for (const n of visibleNodes) layerItems[rank.get(n.id)!].push(n);

  const edgeChains: Array<{ orig: InternalEdge; items: InternalNode[] }> = [];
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
  const transitiveDummyPred = new Map<string, InternalNode>();
  const transitiveOut = new Set<string>();
  for (const e of [...visibleDirect, ...visibleTransitive]) {
    if (e.transitive) transitiveOut.add(e.from);
    const r1 = rank.get(e.from)!;
    const r2 = rank.get(e.to)!;
    const chain: InternalNode[] = [byId.get(e.from)!];
    for (let r = r1 + 1; r < r2; r++) {
      const dNode: InternalNode = {
        id: `__d${dummySeq++}`,
        num: 900_000 + dummySeq,
        state: 'DONE',
        w: DUMMY_W,
        h: 10,
        x: 0,
        y: 0,
        isDummy: true,
        bary: 0,
      };
      layerItems[r].push(dNode);
      if (e.transitive) transitiveDummyPred.set(dNode.id, chain[chain.length - 1]);
      chain.push(dNode);
    }
    chain.push(byId.get(e.to)!);
    edgeChains.push({ orig: e, items: chain });
    if (!e.transitive) {
      for (let i = 0; i < chain.length - 1; i++) registerSeg(chain[i], chain[i + 1]);
    }
  }

  // Initial BFS ordering keeps subtrees untangled before sweeps.
  const bfsOrder = new Map<string, number>();
  let bfsSeq = 0;
  const bfsQ = visibleNodes.filter((n) => rank.get(n.id) === 0).sort((a, b) => a.num - b.num);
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

  // 7. Symmetric X assignment without rightward drift.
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

  // 8. Detect wide fans (>=5 single-parent children on one layer) and pack them into 3 columns.
  const fanGroups: FanGroup[] = [];
  const wrappedInfo = new Map<string, { fg: FanGroup; row: number; col: number }>();

  const tryRegisterFan = (parentId: string, targetRank: number, candidates: InternalNode[]) => {
    const eligible = candidates.filter((c) => (outAdj.get(c.id)?.length ?? 0) <= 1);
    if (eligible.length < fanThreshold) return;
    // Place leaves (0 outgoing) on upper rows and continuing nodes on the bottom row.
    eligible.sort((a, b) => (outAdj.get(a.id)?.length ?? 0) - (outAdj.get(b.id)?.length ?? 0) || a.num - b.num);
    const cols = Math.min(fanCols, eligible.length);
    const colCardW = Math.max(CARD_W, ...eligible.map((k) => k.w));
    const gridW = cols * colCardW + (cols - 1) * FAN_GAP_X;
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
  for (const parent of visibleNodes) {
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
      if (info.row < maxR && ((outAdj.get(k.id)?.length ?? 0) > 0 || transitiveOut.has(k.id))) {
        const list = colBlocked.get(info.col) ?? [];
        list.push({ node: k, row: info.row });
        colBlocked.set(info.col, list);
      }
    }
    for (const [col, list] of colBlocked) {
      // Bottom-most blocked row takes the leftmost lane inside the gap so downward exits never cross.
      list.sort((a, b) => b.row - a.row);
      const colRight = col * (fg.colCardW + FAN_GAP_X) + fg.colCardW;
      const gapMid = colRight + FAN_GAP_X / 2;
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
        if (it.isDummy) {
          const dp = transitiveDummyPred.get(it.id);
          if (dp) return getExitAnchorX(dp);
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
            k.x = block.fg.gridStartX + col * (block.fg.colCardW + FAN_GAP_X) + (block.fg.colCardW - k.w) / 2;
          });
        }
      });
    }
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

  // 9. Compute Y per layer (respecting multi-row wrapped fan heights).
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

  // 10. Route edges cleanly (comb/bus-bar for wrapped fan rows >= 1, bypass lanes for blocked upper fan nodes, cubic Beziers for standard/dummy chains, arcs to the right of their cards).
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

    if (dstWrap && dstWrap.fg.parentId === e.from && !e.transitive) {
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
  for (const edge of visibleArcs) {
    if (edge.mutual) {
      cycleNodeSet.add(edge.from);
      cycleNodeSet.add(edge.to);
    }
  }
  const arcs = routeSideArcs(
    visibleArcs,
    visibleNodes.map((n) => ({ id: n.id, x: n.x, y: n.y, width: n.w, height: n.h })),
  );
  routedEdges.push(...arcs.edges);

  // 11. Finalize nodes and bounding box.
  const positionedNodes: LayoutPositionedNode[] = visibleNodes.map((n) => {
    const collapsibleDoneCount = collapsibleMap.get(n.id)?.size ?? 0;
    const collapsedCount = collapsedCountByRoot.get(n.id) ?? 0;
    return {
      id: n.id,
      x: n.x,
      y: n.y,
      width: n.w,
      height: n.h,
      rank: rank.get(n.id)!,
      primaryParentId: primaryParent.get(n.id) ?? null,
      hasCycle: cycleNodeSet.has(n.id),
      collapsibleDoneCount,
      collapsedCount,
    };
  });

  const maxY = Math.max(...positionedNodes.map((n) => n.y + n.height));
  const width = Math.max(
    ...visibleNodes.map((n) => n.x + n.w + PAD_X),
    ...fanGroups.map((fg) => fg.gridStartX + fg.gridW + fg.extraRightW + PAD_X),
    arcs.right,
  );
  const height = maxY + PAD_Y;

  return {
    nodes: positionedNodes,
    edges: routedEdges,
    width,
    height,
    stats: {
      directEdgeCount: visibleDirect.length,
      cycleEdgeCount: visibleArcs.filter((edge) => edge.mutual).length,
      transitiveEdgeCount,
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

/** All numbers of the paths built here are `x y` pairs. */
function translatePath(path: string, { dx, dy }: CardOffset): string {
  return path.replace(/(-?[\d.e+-]+) (-?[\d.e+-]+)/g, (_, x, y) => `${Number(x) + dx} ${Number(y) + dy}`);
}

/**
 * The layout with the dragged cards moved, never left of or above the canvas. A link between two cards moved alike keeps
 * its route; a link with otherwise moved ends becomes a plain curve from the bottom of one card to the top of the other.
 * Without a moved card the layout itself is returned.
 */
export function applyCardOffsets(layout: TicketLayoutResult, offsets: CardOffsets): TicketLayoutResult {
  const shifts = new Map<string, CardOffset>();
  const nodes = layout.nodes.map((node) => {
    const offset = offsets.get(node.id);
    if (!offset) return node;
    const x = Math.max(0, node.x + offset.dx);
    const y = Math.max(0, node.y + offset.dy);
    if (Math.abs(x - node.x) < SHIFT_EPSILON && Math.abs(y - node.y) < SHIFT_EPSILON) return node;
    shifts.set(node.id, { dx: x - node.x, dy: y - node.y });
    return { ...node, x, y };
  });
  if (shifts.size === 0) return layout;

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const arcs = routeSideArcs(
    layout.edges.filter((e) => e.laneX !== undefined),
    nodes,
  );
  const arcById = new Map(arcs.edges.map((e) => [e.id, e]));
  const still: CardOffset = { dx: 0, dy: 0 };
  const edges = layout.edges.map((edge) => {
    const arc = arcById.get(edge.id);
    if (arc) return arc;
    if (!shifts.has(edge.from) && !shifts.has(edge.to)) return edge;
    const a = shifts.get(edge.from) ?? still;
    const b = shifts.get(edge.to) ?? still;
    if (Math.abs(a.dx - b.dx) < SHIFT_EPSILON && Math.abs(a.dy - b.dy) < SHIFT_EPSILON) {
      return { ...edge, path: translatePath(edge.path, a) };
    }
    const u = byId.get(edge.from)!;
    const v = byId.get(edge.to)!;
    const x1 = u.x + u.width / 2;
    const y1 = u.y + u.height;
    const x2 = v.x + v.width / 2;
    const y2 = v.y;
    const bend = Math.max(40, Math.abs(y2 - y1) * 0.52);
    return { ...edge, path: `M ${x1} ${y1} C ${x1} ${y1 + bend}, ${x2} ${y2 - bend}, ${x2} ${y2}` };
  });

  return {
    ...layout,
    nodes,
    edges,
    width: Math.max(arcs.right, ...nodes.map((n) => n.x + n.width + PAD_X)),
    height: Math.max(...nodes.map((n) => n.y + n.height)) + PAD_Y,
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

/**
 * Starts a drag of one card, or of its branch. The returned function gives the offsets for a pointer shift in canvas
 * units since the start; the shift of the whole group stops where a shown card reaches the left or the top edge.
 */
export function startCardDrag(
  layout: TicketLayoutResult,
  offsets: CardOffsets,
  cardId: string,
  withBranch = false,
): (dx: number, dy: number) => CardOffsets {
  const shown = applyCardOffsets(layout, offsets).nodes;
  const ids = withBranch ? branchIds(shown, cardId) : new Set([cardId]);
  const start = new Map<string, CardOffset>();
  let minDx = -Infinity;
  let minDy = -Infinity;
  shown.forEach((n, i) => {
    if (!ids.has(n.id)) return;
    // The offset the card really has: the stored one may reach past the edge after a new layout.
    start.set(n.id, { dx: n.x - layout.nodes[i].x, dy: n.y - layout.nodes[i].y });
    minDx = Math.max(minDx, -n.x);
    minDy = Math.max(minDy, -n.y);
  });
  return (dx, dy) => {
    const next = new Map(offsets);
    for (const [id, from] of start) next.set(id, { dx: from.dx + Math.max(dx, minDx), dy: from.dy + Math.max(dy, minDy) });
    return next;
  };
}
