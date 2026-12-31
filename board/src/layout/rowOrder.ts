import type { RankedTree } from './ranks.ts';
import { ticketNumber, type CanvasLink } from './ticketLinks.ts';

/** What stands in a row: a card, or a dummy, the point at which a line longer than one row passes through it. */
export interface RowItem {
  id: string;
  num: number;
  w: number;
  h: number;
  x: number;
  y: number;
  isDummy: boolean;
  bary: number;
}

export interface Rows {
  /** The items by rank, each row from left to right. `repackBelowFans` may put them in another order and leaves this one as it is. */
  layers: RowItem[][];
  /** Every drawn link through the items on its way, from card to card. */
  chains: readonly { link: CanvasLink; items: readonly RowItem[] }[];
  /** The items of the rows right above and right below that an item is tied to. */
  predsOf: ReadonlyMap<string, readonly RowItem[]>;
  succsOf: ReadonlyMap<string, readonly RowItem[]>;
}

const DUMMY_W = 16;
const SWEEPS = 10;

/** The rows with their cards, each of the size `sizeOf` tells, and with a dummy in every row that a long link passes. */
export function buildRows(ids: readonly string[], { rankOf, maxRank }: RankedTree, links: readonly CanvasLink[], sizeOf: (id: string) => Pick<RowItem, 'w' | 'h'>): Rows {
  const cards = ids.map((id): RowItem => ({ id, num: ticketNumber(id), ...sizeOf(id), x: 0, y: 0, isDummy: false, bary: 0 }));
  const byId = new Map(cards.map((n) => [n.id, n]));
  const layers: RowItem[][] = Array.from({ length: maxRank + 1 }, () => []);
  for (const n of cards) layers[rankOf.get(n.id)!].push(n);

  const predsOf = new Map<string, RowItem[]>();
  const succsOf = new Map<string, RowItem[]>();
  const registerSeg = (a: RowItem, b: RowItem) => {
    const ps = predsOf.get(b.id);
    if (ps) ps.push(a);
    else predsOf.set(b.id, [a]);
    const ss = succsOf.get(a.id);
    if (ss) ss.push(b);
    else succsOf.set(a.id, [b]);
  };

  let dummySeq = 0;
  const chains = links.map((link) => {
    const r1 = rankOf.get(link.from)!;
    const r2 = rankOf.get(link.to)!;
    const items: RowItem[] = [byId.get(link.from)!];
    for (let r = r1 + 1; r < r2; r++) {
      const dummy: RowItem = { id: `__d${dummySeq++}`, num: 900_000 + dummySeq, w: DUMMY_W, h: 10, x: 0, y: 0, isDummy: true, bary: 0 };
      layers[r].push(dummy);
      items.push(dummy);
    }
    items.push(byId.get(link.to)!);
    for (let i = 0; i < items.length - 1; i++) registerSeg(items[i], items[i + 1]);
    return { link, items };
  });
  return { layers, chains, predsOf, succsOf };
}

/** Puts the rows into the order in which the lines between them cross the least. */
export function orderRows(rows: Rows, tree: RankedTree): void {
  orderByBreadth(rows, tree);
  reduceCrossings(rows);
}

/** Initial BFS ordering keeps subtrees untangled before sweeps. */
function orderByBreadth({ layers }: Rows, { childrenOf }: RankedTree): void {
  const byId = new Map(layers.flat().map((n) => [n.id, n]));
  const bfsOrder = new Map<string, number>();
  let bfsSeq = 0;
  const bfsQ = [...layers[0]].sort((a, b) => a.num - b.num);
  const bfsSeen = new Set<string>(bfsQ.map((n) => n.id));
  while (bfsQ.length > 0) {
    const cur = bfsQ.shift()!;
    bfsOrder.set(cur.id, bfsSeq++);
    const children = childrenOf.get(cur.id)!.map((id) => byId.get(id)!).sort((a, b) => a.num - b.num);
    for (const ch of children) {
      if (!bfsSeen.has(ch.id)) {
        bfsSeen.add(ch.id);
        bfsQ.push(ch);
      }
    }
  }
  for (const arr of layers) {
    arr.sort((a, b) => (bfsOrder.get(a.id) ?? a.num) - (bfsOrder.get(b.id) ?? b.num));
  }
}

/** The place of every item in its row. */
function layerPos(arr: readonly RowItem[]): Map<string, number> {
  const m = new Map<string, number>();
  arr.forEach((it, idx) => m.set(it.id, idx));
  return m;
}

/** Barycenter sweeps with adjacent transposes; the best order of all sweeps is kept. */
function reduceCrossings({ layers, predsOf, succsOf }: Rows): void {
  const maxRank = layers.length - 1;
  const countCrossings = (upper: readonly RowItem[], lower: readonly RowItem[]): number => {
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

  /** The crossings of the lines above the row `r`, in the order `arr`, and below it. */
  const crossingsAround = (r: number, arr: readonly RowItem[]): number =>
    (r > 0 ? countCrossings(layers[r - 1], arr) : 0) + (r < maxRank ? countCrossings(arr, layers[r + 1]) : 0);

  const totalCrossings = (): number => {
    let sum = 0;
    for (let r = 0; r < maxRank; r++) sum += countCrossings(layers[r], layers[r + 1]);
    return sum;
  };

  const sweepDown = () => {
    for (let r = 1; r <= maxRank; r++) {
      const prev = layerPos(layers[r - 1]);
      layers[r].forEach((it, idx) => {
        const ps = predsOf.get(it.id);
        it.bary = ps && ps.length > 0 ? ps.reduce((s, p) => s + (prev.get(p.id) ?? 0), 0) / ps.length : idx;
      });
      layers[r].sort((a, b) => a.bary - b.bary || a.num - b.num);
    }
  };

  const sweepUp = () => {
    for (let r = maxRank - 1; r >= 0; r--) {
      const next = layerPos(layers[r + 1]);
      const curLen = Math.max(1, layers[r].length);
      const nextLen = Math.max(1, layers[r + 1].length);
      layers[r].forEach((it, idx) => {
        const ss = succsOf.get(it.id);
        it.bary = ss && ss.length > 0 ? ss.reduce((s, p) => s + (next.get(p.id) ?? 0), 0) / ss.length : (idx / curLen) * nextLen;
      });
      layers[r].sort((a, b) => a.bary - b.bary || a.num - b.num);
    }
  };

  /** Swaps neighbours in every row for as long as that takes a crossing away. */
  const transpose = () => {
    for (let r = 0; r <= maxRank; r++) {
      const arr = layers[r];
      let improved = true;
      while (improved) {
        improved = false;
        for (let i = 0; i < arr.length - 1; i++) {
          const before = crossingsAround(r, arr);
          [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
          const after = crossingsAround(r, arr);
          if (after < before) improved = true;
          else [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
        }
      }
    }
  };

  let bestOrder = layers.map((arr) => [...arr]);
  let bestCross = totalCrossings();
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    if (sweep % 2 === 0) sweepDown();
    else sweepUp();
    transpose();
    const cNow = totalCrossings();
    if (cNow < bestCross) {
      bestCross = cNow;
      bestOrder = layers.map((arr) => [...arr]);
    }
  }
  bestOrder.forEach((arr, r) => {
    layers[r] = arr;
  });
}
