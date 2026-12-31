import { FAN_GAP_Y, type FanGroup, type Fans } from './fans.ts';
import { curveTo, polyline, straightTo, type LinePath, type PathPiece, type Point } from './linePath.ts';
import type { LayoutRoutedEdge } from './picture.ts';
import type { RowItem, Rows } from './rowOrder.ts';

/** How far over a fan the line to its cards goes aside, and how far under it a line out of it is free to turn. */
const FAN_BUS_RISE = 20;
const FAN_CLEAR = 12;
/** How far under its card a line goes aside to a lane between the columns. */
const LANE_TURN = 6;

export type TreeLine = Pick<LayoutRoutedEdge, 'from' | 'to' | 'path'>;

/** The way out of a card of a fan, down to where only the lane or the free room under the card lies ahead. */
interface FanExit {
  way: [Point, ...Point[]];
  /** The x of the way down, and the height at which it has left the fan. */
  x: number;
  belowFanY: number;
}

const bottomOf = (n: RowItem): Point => ({ x: n.x + n.w / 2, y: n.y + n.h });
const topOf = (n: RowItem): Point => ({ x: n.x + n.w / 2, y: n.y });

/**
 * The lines of the tree, from the bottom of a card to the top of another: right-angled into a wrapped fan, curves
 * through the dummies everywhere else. `rowTops` are the heights at which the rows begin. A line that leaves an item of
 * `freeBelow` goes straight down to the height given there before it turns.
 */
export function routeTreeLines({ chains }: Rows, fans: Fans, rowTops: readonly number[], freeBelow: ReadonlyMap<RowItem, number>): TreeLine[] {
  return chains.map(({ link: { from, to }, items }) => {
    const exit = fanExit(items[0], fans, rowTops);
    const into = fans.placeOf.get(to);
    const path = into?.fg.parent.id === from ? intoFan(items[0], items[1], into, exit, rowTops) : throughRows(items, exit, freeBelow);
    return { from, to, path };
  });
}

function fanExit(card: RowItem, { placeOf, bypassLaneRelX }: Fans, rowTops: readonly number[]): FanExit | null {
  const place = placeOf.get(card.id);
  if (!place) return null;
  const { fg, row } = place;
  const bottom = bottomOf(card);
  const belowFanY = rowTops[fg.rank] + fg.totalHeight + FAN_CLEAR;
  const relLane = bypassLaneRelX.get(card.id);
  if (relLane === undefined) return { way: [bottom], x: bottom.x, belowFanY };
  const laneX = fg.gridStartX + relLane;
  const exitY = rowTops[fg.rank] + fg.rowOffsets[row] + fg.rowHeights[row] + LANE_TURN;
  return { way: [bottom, { x: bottom.x, y: exitY }, { x: laneX, y: exitY }], x: laneX, belowFanY };
}

/** Along the line over the fan to the column of the card; to a lower row down the gutter and along the gap over that row. */
function intoFan(parent: RowItem, child: RowItem, { fg, row }: { fg: FanGroup; row: number }, exit: FanExit | null, rowTops: readonly number[]): LinePath {
  const start = bottomOf(parent);
  const end = topOf(child);
  const busY = rowTops[fg.rank] - FAN_BUS_RISE;
  const way: [Point, ...Point[]] = exit ? [...exit.way, { x: exit.x, y: busY }] : [start, { x: start.x, y: busY }];
  if (row === 0) {
    way.push({ x: end.x, y: busY });
  } else {
    const rowBusY = end.y - FAN_GAP_Y / 2;
    way.push({ x: fg.gutterX, y: busY }, { x: fg.gutterX, y: rowBusY }, { x: end.x, y: rowBusY });
  }
  way.push(end);
  return polyline(way);
}

/** A curve from item to item; a line out of a fan first goes straight down past it. */
function throughRows(items: readonly RowItem[], exit: FanExit | null, freeBelow: ReadonlyMap<RowItem, number>): LinePath {
  const pieces: PathPiece[] = [];
  const start = bottomOf(items[0]);
  let from = start;
  let leastBend = 20;
  if (exit) {
    pieces.push(...polyline([...exit.way, { x: exit.x, y: exit.belowFanY }]).pieces);
    from = { x: exit.x, y: exit.belowFanY };
    leastBend = 16;
  }
  items.slice(1).forEach((item, idx) => {
    const free = freeBelow.get(items[idx]) ?? from.y;
    if (from.y < free) {
      from = { x: from.x, y: free };
      pieces.push(straightTo(from.x, from.y));
    }
    const to = topOf(item);
    const dy = Math.max(leastBend, (to.y - from.y) * 0.52);
    pieces.push(curveTo({ x: from.x, y: from.y + dy }, { x: to.x, y: to.y - dy }, to));
    from = to;
    leastBend = 20;
  });
  return { start, pieces };
}
