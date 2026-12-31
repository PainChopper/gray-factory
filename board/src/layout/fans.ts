import { CARD_W } from './picture.ts';
import type { RankedTree } from './ranks.ts';
import type { RowItem } from './rowOrder.ts';
import { DIRECT_GAP } from './sideArcs.ts';

/** Many children of one parent, wrapped into a grid that takes one row of the tree. */
export interface FanGroup {
  parent: RowItem;
  rank: number;
  kids: readonly RowItem[];
  cols: number;
  colCardW: number;
  /** The gap after each column but the last. */
  colGaps: readonly number[];
  gridW: number;
  /** The left edge of the grid; 0 until `repackBelowFans` gives the fan its place. */
  gridStartX: number;
  extraRightW: number;
  rowHeights: readonly number[];
  rowOffsets: readonly number[];
  totalHeight: number;
  /** The x of the line that leads to the lower rows; 0 until `repackBelowFans`, like `gridStartX`. */
  gutterX: number;
}

export interface Fans {
  groups: readonly FanGroup[];
  /** The fan of a wrapped card, and its place in the grid. */
  placeOf: ReadonlyMap<string, { fg: FanGroup; row: number; col: number }>;
  /** The x, from the left edge of the grid, of the lane past the cards that stand right below a wrapped card with children. */
  bypassLaneRelX: ReadonlyMap<string, number>;
}

/** At least so many children wrap, into a grid of so many columns. */
export const FAN_WRAP_THRESHOLD = 5;
export const FAN_COLUMNS = 3;
export const FAN_GAP_X = 20;
export const FAN_GAP_Y = 26;

/** The left edge of a fan column, from the left edge of its grid. */
export function colLeft(fg: FanGroup, col: number): number {
  return fg.colGaps.slice(0, col).reduce((s, g) => s + fg.colCardW + g, 0);
}

/** The x at which the lines of an item leave it downwards. */
export function exitX({ placeOf, bypassLaneRelX }: Fans, node: RowItem): number {
  const relLane = bypassLaneRelX.get(node.id);
  const place = placeOf.get(node.id);
  return relLane !== undefined && place ? place.fg.gridStartX + relLane : node.x + node.w / 2;
}

/** Detects wide fans and packs them into columns. `linked` tells the pairs that need room for a straight arrow. */
export function wrapFans(cards: readonly RowItem[], { rankOf, childrenOf, linksInto }: RankedTree, linked: (a: string, b: string) => boolean): Fans {
  const byId = new Map(cards.map((n) => [n.id, n]));
  const childCount = (n: RowItem) => childrenOf.get(n.id)!.length;
  const groups: FanGroup[] = [];
  for (const parent of cards) {
    const rank = rankOf.get(parent.id)! + 1;
    // A child of several parents stays out of the grid, and so does one with several children; a block counts as one child.
    const kids = childrenOf
      .get(parent.id)!
      .map((id) => byId.get(id)!)
      .filter((c) => rankOf.get(c.id) === rank && linksInto.get(c.id)!.length === 1 && childCount(c) <= 1);
    if (kids.length < FAN_WRAP_THRESHOLD) continue;
    // Place leaves (0 outgoing) on upper rows and continuing nodes on the bottom row.
    kids.sort((a, b) => childCount(a) - childCount(b) || a.num - b.num);
    groups.push(gridOf(parent, rank, kids, linked));
  }
  const placeOf = new Map(groups.flatMap((fg) => fg.kids.map((k, idx) => [k.id, { fg, row: Math.floor(idx / fg.cols), col: idx % fg.cols }] as const)));
  const bypassLaneRelX = new Map<string, number>();
  for (const fg of groups) {
    for (const [id, relX] of bypassLanes(fg, (n) => childCount(n) > 0)) bypassLaneRelX.set(id, relX);
  }
  return { groups, placeOf, bypassLaneRelX };
}

function gridOf(parent: RowItem, rank: number, kids: readonly RowItem[], linked: (a: string, b: string) => boolean): FanGroup {
  const cols = Math.min(FAN_COLUMNS, kids.length);
  const colCardW = Math.max(CARD_W, ...kids.map((k) => k.w));
  // A column gap with a `forward` pair in any row is widened for all rows, to keep the columns straight.
  const colGaps = Array.from({ length: cols - 1 }, (_, col) =>
    kids.some((k, i) => i % cols === col && i + 1 < kids.length && linked(k.id, kids[i + 1].id)) ? DIRECT_GAP : FAN_GAP_X,
  );
  const gridW = cols * colCardW + colGaps.reduce((s, g) => s + g, 0);
  const rowCount = Math.ceil(kids.length / cols);
  const rowHeights: number[] = [];
  const rowOffsets: number[] = [];
  let accY = 0;
  for (let row = 0; row < rowCount; row++) {
    const slice = kids.slice(row * cols, (row + 1) * cols);
    const rh = Math.max(...slice.map((k) => k.h));
    rowHeights.push(rh);
    rowOffsets.push(accY);
    accY += rh + (row < rowCount - 1 ? FAN_GAP_Y : 0);
  }
  return { parent, rank, kids, cols, colCardW, colGaps, gridW, gridStartX: 0, extraRightW: 0, rowHeights, rowOffsets, totalHeight: accY, gutterX: 0 };
}

/** Assigns vertical lanes between the columns to the cards that go on and have another card right below; the last column may need room to the right. */
function bypassLanes(fg: FanGroup, goesOn: (n: RowItem) => boolean): Map<string, number> {
  const lanes = new Map<string, number>();
  for (let col = 0; col < fg.cols; col++) {
    const column = fg.kids.filter((_, idx) => idx % fg.cols === col);
    // Bottom-most blocked row takes the leftmost lane inside the gap so downward exits never cross.
    const blocked = column.slice(0, -1).filter(goesOn).reverse();
    const colRight = colLeft(fg, col) + fg.colCardW;
    const gapMid = colRight + (fg.colGaps[col] ?? FAN_GAP_X) / 2;
    const count = blocked.length;
    const step = count <= 1 ? 0 : Math.min(5, 12 / (count - 1));
    blocked.forEach((node, idx) => {
      const relX = gapMid - ((count - 1) * step) / 2 + idx * step;
      lanes.set(node.id, relX);
      if (col === fg.cols - 1) fg.extraRightW = Math.max(fg.extraRightW, relX - fg.gridW + 6);
    });
  }
  return lanes;
}
