import type { TicketLink } from '../model';
import { clearBlocks, joinBlocks, openBlocks, sizeIn } from './blocks.ts';
import { wrapFans } from './fans.ts';
import { CARD_W, PAD_X, PAD_Y, type TicketLayoutResult } from './picture.ts';
import { primaryParent, rankTickets } from './ranks.ts';
import { buildRows, orderRows } from './rowOrder.ts';
import { alignRows, moveToLeftEdge, repackBelowFans, spreadPairs, stackRows } from './rowPlaces.ts';
import { routeSideArcs } from './sideArcs.ts';
import { pathRepeatTest, splitLinks, ticketNumber, type LayoutTicketEdgeInput } from './ticketLinks.ts';
import { routeTreeLines } from './treeLines.ts';

export interface LayoutTicketNodeInput {
  id: string;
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

/**
 * The automatic layout of the tickets of a task: rows from top to bottom, an arrow for every link that repeats no path.
 * The items of the rows and the fans get their places step by step, each step going on from what the one before has set.
 */
export function layoutTicketGraph(inputNodes: readonly LayoutTicketNodeInput[], inputEdges: readonly LayoutTicketEdgeInput[]): TicketLayoutResult {
  if (inputNodes.length === 0) {
    return { nodes: [], edges: [], left: 0, top: 0, width: CARD_W + PAD_X * 2, height: PAD_Y * 2, cycleNodeIds: [] };
  }
  const ids = inputNodes.map((n) => n.id);

  // Which links are drawn: down the tree, and as arcs beside it.
  const { back, arcs } = splitLinks(new Set(ids), inputEdges);
  const repeatsPath = pathRepeatTest(back);
  const treeLinks = back.filter((link) => !repeatsPath(link));
  const forwardPairs = new Set(arcs.filter((link) => link.kind === 'forward').map(({ from, to }) => `${from} ${to}`));
  const linked = (a: string, b: string) => forwardPairs.has(`${a} ${b}`) || forwardPairs.has(`${b} ${a}`);

  // In which row a card stands, and where in the row.
  const tree = rankTickets(ids, treeLinks);
  // From here to the arrows, many cards with the same links are one item of their row.
  const blocks = joinBlocks(ids, treeLinks, tree, linked);
  const rows = buildRows(blocks.ids, blocks, blocks.links, (id) => sizeIn(blocks, id));
  orderRows(rows, blocks);

  // Where the cards stand from left to right.
  const itemOf = new Map(rows.layers.flat().map((item) => [item.id, item]));
  const items = blocks.ids.map((id) => itemOf.get(id)!);
  alignRows(rows);
  const fans = wrapFans(items, blocks, linked);
  repackBelowFans(rows, fans);
  spreadPairs(rows, fans, linked);
  moveToLeftEdge(rows, fans);

  // Where they stand from top to bottom.
  const rowTops = stackRows(rows, fans);

  // The arrows between the placed cards.
  const lines = routeTreeLines(rows, fans, rowTops, clearBlocks(blocks, rows));
  const { boxes, edges: treeLines } = openBlocks(blocks, items, lines, treeLinks);
  const cyclic = new Set(arcs.filter((link) => link.mutual).flatMap(({ from, to }) => [from, to]));
  const nodes = ids.map((id) => {
    const { x, y, w, h } = boxes.get(id)!;
    return { id, x, y, width: w, height: h, primaryParentId: primaryParent(tree, id), hasCycle: cyclic.has(id) };
  });
  const sideArcs = routeSideArcs(arcs, nodes);

  return {
    nodes,
    edges: [...treeLines, ...sideArcs.edges],
    left: 0,
    top: 0,
    width: Math.max(...items.map((it) => it.x + it.w + PAD_X), ...fans.groups.map((fg) => fg.gridStartX + fg.gridW + fg.extraRightW + PAD_X), sideArcs.right),
    height: Math.max(...nodes.map((n) => n.y + n.height)) + PAD_Y,
    cycleNodeIds: [...cyclic].sort((a, b) => ticketNumber(a) - ticketNumber(b)),
  };
}
