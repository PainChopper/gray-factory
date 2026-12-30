import { colLeft, exitX, type FanGroup, type Fans } from './fans.ts';
import { DEFAULT_GAP_X, PAD_X, PAD_Y } from './picture.ts';
import type { RowItem, Rows } from './rowOrder.ts';
import { DIRECT_GAP } from './sideArcs.ts';

/** The room between two rows. */
const RANK_GAP = 54;
/** The room on both sides of a dummy. */
const DUMMY_GAP = 14;
/** The room to the left of a fan for the line that leads to its lower rows. */
const FAN_GUTTER = 18;
/** How many times the rows are drawn to their neighbours. */
const RELAX_PASSES = 6;

/** The least room between two neighbours of a row. */
function gapBetween(a: { isDummy: boolean }, b: { isDummy: boolean }): number {
  return a.isDummy || b.isDummy ? DUMMY_GAP : DEFAULT_GAP_X;
}

/** Symmetric X assignment without rightward drift: the rows are centred, then every item is drawn to the middle of those it is tied to. */
export function alignRows({ layers, predsOf, succsOf }: Rows): void {
  for (const arr of layers) {
    const totalW = arr.reduce((s, it, idx) => s + it.w + (idx > 0 ? gapBetween(arr[idx - 1], it) : 0), 0);
    let curX = -totalW / 2;
    arr.forEach((it, idx) => {
      if (idx > 0) curX += gapBetween(arr[idx - 1], it);
      it.x = curX;
      curX += it.w;
    });
  }
  for (let pass = 0; pass < RELAX_PASSES; pass++) {
    for (let r = 1; r < layers.length; r++) relaxLayer(layers[r], predsOf);
    for (let r = layers.length - 2; r >= 0; r--) relaxLayer(layers[r], succsOf);
  }
}

function relaxLayer(arr: readonly RowItem[], neighbors: ReadonlyMap<string, readonly RowItem[]>): void {
  for (const it of arr) {
    const ns = neighbors.get(it.id);
    if (!ns || ns.length === 0) continue;
    const target = ns.reduce((s, n) => s + (n.x + n.w / 2), 0) / ns.length;
    it.x = it.x * 0.2 + (target - it.w / 2) * 0.8;
  }
  packSymmetric(arr);
}

/** Moves the items of a row apart, from its middle to both sides. */
function packSymmetric(arr: readonly RowItem[]): void {
  if (arr.length <= 1) return;
  const mid = Math.floor(arr.length / 2);
  const pushRight = (i: number) => {
    const g = gapBetween(arr[i], arr[i + 1]);
    if (arr[i + 1].x < arr[i].x + arr[i].w + g) arr[i + 1].x = arr[i].x + arr[i].w + g;
  };
  for (let i = mid; i < arr.length - 1; i++) pushRight(i);
  for (let i = mid; i > 0; i--) {
    const g = gapBetween(arr[i - 1], arr[i]);
    if (arr[i - 1].x + arr[i - 1].w + g > arr[i].x) arr[i - 1].x = arr[i].x - g - arr[i - 1].w;
  }
  for (let i = 0; i < arr.length - 1; i++) pushRight(i);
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

/** What moves as one when a row is packed: an item, or a whole fan. */
interface LayerBlock {
  desiredX: number;
  desiredCenter: number;
  width: number;
  isDummy: boolean;
  orderKey: number;
  put: (x: number) => void;
}

/** Packs the rows anew from the earliest wrapped fan down: a fan takes another room than its cards in one row did. */
export function repackBelowFans({ layers, predsOf }: Rows, fans: Fans): void {
  if (fans.groups.length === 0) return;
  for (let r = Math.min(...fans.groups.map((fg) => fg.rank)); r < layers.length; r++) {
    const oldIdx = new Map(layers[r].map((it, idx) => [it.id, idx]));
    const blocks = [
      ...layers[r].filter((it) => !fans.placeOf.has(it.id)).map((it): LayerBlock => {
        // Fans sit one rank below their parent, so `r` is at least 1 here.
        const ps = predsOf.get(it.id);
        const center = ps && ps.length > 0 ? ps.reduce((s, p) => s + exitX(fans, p), 0) / ps.length : it.x + it.w / 2;
        return {
          desiredX: center - it.w / 2,
          desiredCenter: center,
          width: it.w,
          isDummy: it.isDummy,
          orderKey: oldIdx.get(it.id)!,
          put: (x) => {
            it.x = x;
          },
        };
      }),
      ...fans.groups.filter((fg) => fg.rank === r).map((fg): LayerBlock => {
        const center = exitX(fans, fg.parent);
        return {
          desiredX: center - fg.gridW / 2 - FAN_GUTTER,
          desiredCenter: center,
          width: fg.gridW + FAN_GUTTER + fg.extraRightW,
          isDummy: false,
          orderKey: Math.min(...fg.kids.map((k) => oldIdx.get(k.id) ?? 0)),
          put: (x) => putFan(fg, x),
        };
      }),
    ].sort((a, b) => a.desiredCenter - b.desiredCenter || a.orderKey - b.orderKey);
    const xs = packOptimalX(blocks.map((b, i) => ({ desiredX: b.desiredX, width: b.width, gapAfter: i < blocks.length - 1 ? gapBetween(b, blocks[i + 1]) : 0 })));
    blocks.forEach((block, i) => block.put(xs[i]));
  }
}

function putFan(fg: FanGroup, x: number): void {
  fg.gutterX = x + 4;
  fg.gridStartX = x + FAN_GUTTER;
  fg.kids.forEach((k, idx) => {
    k.x = fg.gridStartX + colLeft(fg, idx % fg.cols) + (fg.colCardW - k.w) / 2;
  });
}

function moveFan(fg: FanGroup, d: number): void {
  fg.gridStartX += d;
  fg.gutterX += d;
  for (const k of fg.kids) k.x += d;
}

/**
 * Two cards with a `forward` link standing side by side, with only vertical lines between, are put `DIRECT_GAP` apart.
 * Only their row is spread, with the lines passing through it, half to each side; the other rows stay.
 */
export function spreadPairs({ layers }: Rows, fans: Fans, linked: (a: string, b: string) => boolean): void {
  layers.forEach((layer, r) => {
    // A block is a card, a point of a long line or a whole wrapped fan; `first` and `last` are its outer cards by fan row.
    const blocks = [
      ...layer
        .filter((it) => !fans.placeOf.has(it.id))
        .map((it) => {
          const cards = it.isDummy ? [] : [it];
          return { x: it.x, first: cards, last: cards, move: (d: number) => void (it.x += d) };
        }),
      ...fans.groups
        .filter((fg) => fg.rank === r)
        .map((fg) => {
          const first = fg.kids.filter((_, i) => i % fg.cols === 0);
          return {
            x: fg.gridStartX,
            first,
            last: first.map((_, row) => fg.kids[Math.min((row + 1) * fg.cols, fg.kids.length) - 1]),
            move: (d: number) => moveFan(fg, d),
          };
        }),
    ].sort((a, b) => a.x - b.x);
    let spread = 0;
    let before: readonly RowItem[] = [];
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
  });
}

/** Moves the whole tree to where the canvas begins. */
export function moveToLeftEdge({ layers }: Rows, { groups }: Fans): void {
  const allItems = layers.flat();
  const shiftX = PAD_X - Math.min(...allItems.map((it) => it.x), ...groups.map((fg) => fg.gutterX));
  for (const it of allItems) it.x += shiftX;
  for (const fg of groups) {
    fg.gutterX += shiftX;
    fg.gridStartX += shiftX;
  }
}

/** Gives every item its height on the canvas, a wrapped fan taking all its rows of cards. The tops of the rows are returned. */
export function stackRows({ layers }: Rows, { groups, placeOf }: Fans): number[] {
  const tops: number[] = [];
  let top = PAD_Y;
  layers.forEach((layer, r) => {
    // There is a card in every row: the longest path has one in each.
    const height = Math.max(...layer.filter((it) => !it.isDummy).map((n) => n.h), ...groups.filter((fg) => fg.rank === r).map((fg) => fg.totalHeight));
    for (const it of layer) {
      const place = placeOf.get(it.id);
      if (place) it.y = top + place.fg.rowOffsets[place.row];
      else it.y = it.isDummy ? top + height * 0.5 : top;
    }
    tops.push(top);
    top = top + height + RANK_GAP;
  });
  return tops;
}
