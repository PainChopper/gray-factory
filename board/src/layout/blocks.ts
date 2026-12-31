import { FAN_COLUMNS, FAN_GAP_X, FAN_WRAP_THRESHOLD } from './fans.ts';
import { polyline, type LinePath, type Point } from './linePath.ts';
import { CARD_H, CARD_W, type LayoutRoutedEdge } from './picture.ts';
import type { RankedTree } from './ranks.ts';
import type { RowItem, Rows } from './rowOrder.ts';
import { DIRECT_GAP } from './sideArcs.ts';
import { ticketNumber, type CanvasLink } from './ticketLinks.ts';
import type { TreeLine } from './treeLines.ts';

/** Between two rows of a block go two lines, not one as in a fan: under the upper cards out of them, and over the lower ones into them. */
const ROW_GAP = 40;
const LINE_UNDER = 12;
const LINE_OVER = 18;
/** The room beside the cards, and how far from them the line goes: into the block on the left, out of it on the right. */
const SIDE = 20;
const SIDE_LINE = 12;
/** The room over and under all the cards, and how far from them the lines part and come together. */
const EDGE = 28;
const EDGE_LINE = 22;

type Size = Pick<RowItem, 'w' | 'h'>;
type Box = Pick<RowItem, 'x' | 'y' | 'w' | 'h'>;

/** Cards with the same links, in rows of `FAN_COLUMNS`. `w` and `h` hold the room for their lines too. */
interface Block extends Size {
  cards: readonly string[];
  /** The left edges of the columns, from the left edge of the block. */
  colLefts: readonly number[];
}

/** The tree as the rows are made of it: every block is one big card there, under the id of its first card. */
export interface BlockTree extends RankedTree {
  ids: readonly string[];
  links: readonly CanvasLink[];
  blockOf: ReadonlyMap<string, Block>;
}

/**
 * Joins the cards whose drawn links come from the same cards and lead to the same ones. Such cards stand in one row.
 * Those right under their only parent are left to its fan. `linked` tells the pairs that need room for a straight arrow.
 */
export function joinBlocks(ids: readonly string[], links: readonly CanvasLink[], tree: RankedTree, linked: (a: string, b: string) => boolean): BlockTree {
  const { rankOf, childrenOf, linksInto } = tree;
  const alike = new Map<string, string[]>();
  for (const id of [...ids].sort((a, b) => ticketNumber(a) - ticketNumber(b))) {
    const from = linksInto.get(id)!.map((link) => link.from).sort();
    const to = [...childrenOf.get(id)!].sort();
    if (from.length === 0 || to.length === 0) continue;
    if (from.length === 1 && rankOf.get(id) === rankOf.get(from[0])! + 1) continue;
    const key = `${from.join(' ')}>${to.join(' ')}`;
    const list = alike.get(key);
    if (list) list.push(id);
    else alike.set(key, [id]);
  }
  const blockOf = new Map([...alike.values()].filter((cards) => cards.length >= FAN_WRAP_THRESHOLD).map((cards) => [cards[0], blockFor(cards, linked)]));
  const joined = new Set([...blockOf.values()].flatMap(({ cards }) => cards.slice(1)));
  const isPlaced = (id: string) => !joined.has(id);
  return {
    ...tree,
    ids: ids.filter(isPlaced),
    links: links.filter(({ from, to }) => isPlaced(from) && isPlaced(to)),
    childrenOf: new Map([...childrenOf].map(([id, children]) => [id, children.filter(isPlaced)])),
    blockOf,
  };
}

function blockFor(cards: readonly string[], linked: (a: string, b: string) => boolean): Block {
  const colLefts = [SIDE];
  for (let col = 1; col < FAN_COLUMNS; col++) {
    // As in a fan, a pair with a `forward` link in any row widens the gap for all rows.
    const isWide = cards.some((id, i) => i % FAN_COLUMNS === col && linked(cards[i - 1], id));
    colLefts.push(colLefts[col - 1] + CARD_W + (isWide ? DIRECT_GAP : FAN_GAP_X));
  }
  const rows = Math.ceil(cards.length / FAN_COLUMNS);
  return { cards, colLefts, w: colLefts[FAN_COLUMNS - 1] + CARD_W + SIDE, h: rows * CARD_H + (rows - 1) * ROW_GAP + 2 * EDGE };
}

/** The room a card or a block takes in its row. */
export function sizeIn({ blockOf }: BlockTree, id: string): Size {
  const { w, h } = blockOf.get(id) ?? { w: CARD_W, h: CARD_H };
  return { w, h };
}

/**
 * Makes way for the blocks in their rows, once every item has its height. A block makes its row higher, so every other
 * line goes straight down past it: the heights at which it may turn are returned by the items it leaves.
 */
export function clearBlocks({ blockOf }: BlockTree, { layers }: Rows): ReadonlyMap<RowItem, number> {
  const freeBelow = new Map<RowItem, number>();
  for (const layer of layers) {
    const blocks = layer.filter(({ id }) => blockOf.has(id));
    if (blocks.length === 0) continue;
    const top = blocks[0].y;
    const bottom = Math.max(...blocks.map(({ y, h }) => y + h));
    for (const item of layer) {
      if (item.isDummy) item.y = top;
      freeBelow.set(item, bottom);
    }
  }
  return freeBelow;
}

/** A card in its block. */
interface Place {
  block: RowItem;
  row: number;
  isLastRow: boolean;
  box: Box;
}

/** Puts the cards of the blocks in their places, and gives each its own arrows: they share the way to the block and out of it. */
export function openBlocks({ blockOf }: BlockTree, items: readonly RowItem[], lines: readonly TreeLine[], links: readonly CanvasLink[]): { boxes: ReadonlyMap<string, Box>; edges: LayoutRoutedEdge[] } {
  const boxes = new Map<string, Box>(items.map((item) => [item.id, item]));
  const placeOf = new Map<string, Place>();
  for (const block of items) {
    const { cards, colLefts } = blockOf.get(block.id) ?? { cards: [], colLefts: [] };
    cards.forEach((id, idx) => {
      const row = Math.floor(idx / FAN_COLUMNS);
      const x = block.x + colLefts[idx % FAN_COLUMNS];
      const box = { x, y: block.y + EDGE + row * (CARD_H + ROW_GAP), w: CARD_W, h: CARD_H };
      boxes.set(id, box);
      placeOf.set(id, { block, row, isLastRow: idx + FAN_COLUMNS - (idx % FAN_COLUMNS) >= cards.length, box });
    });
  }
  const pathOf = new Map(lines.map(({ from, to, path }) => [`${from} ${to}`, path]));
  const itemOf = (id: string) => placeOf.get(id)?.block.id ?? id;
  const edges = links.map(({ from, to, kind }): LayoutRoutedEdge => {
    const [out, into] = [placeOf.get(from), placeOf.get(to)];
    // The cards of a block have the same links, so its first card, which stands for it in the rows, has this one too.
    let path = pathOf.get(`${itemOf(from)} ${itemOf(to)}`)!;
    if (out) path = join(wayOut(out), path);
    if (into) path = join(path, wayIn(into));
    return { id: `${from}->${to}:${kind}`, from, to, kind, path };
  });
  return { boxes, edges };
}

/** One way and then the other, which begins where the first one ends. */
function join(first: LinePath, then: LinePath): LinePath {
  return { start: first.start, pieces: [...first.pieces, ...then.pieces] };
}

/** From the middle of the top of the block over its cards; to a lower row down the left side and along the gap over that row. */
function wayIn({ block, row, box }: Place): LinePath {
  const x = box.x + box.w / 2;
  const middle = block.x + block.w / 2;
  const over = block.y + EDGE - EDGE_LINE;
  const way: [Point, ...Point[]] = [{ x: middle, y: block.y }, { x: middle, y: over }];
  if (row > 0) {
    const side = block.x + SIDE - SIDE_LINE;
    way.push({ x: side, y: over }, { x: side, y: box.y - LINE_OVER }, { x, y: box.y - LINE_OVER });
  } else {
    way.push({ x, y: over });
  }
  way.push({ x, y: box.y });
  return polyline(way);
}

/** Under the card, from an upper row down the right side, and under all the cards to the middle of the bottom of the block. */
function wayOut({ block, isLastRow, box }: Place): LinePath {
  const x = box.x + box.w / 2;
  const bottom = block.y + block.h;
  const under = bottom - EDGE + EDGE_LINE;
  const middle = block.x + block.w / 2;
  const way: [Point, ...Point[]] = [{ x, y: box.y + box.h }];
  if (isLastRow) {
    way.push({ x, y: under });
  } else {
    const side = block.x + block.w - SIDE + SIDE_LINE;
    const turn = box.y + box.h + LINE_UNDER;
    way.push({ x, y: turn }, { x: side, y: turn }, { x: side, y: under });
  }
  way.push({ x: middle, y: under }, { x: middle, y: bottom });
  return polyline(way);
}
