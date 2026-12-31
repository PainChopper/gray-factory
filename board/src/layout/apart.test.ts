import assert from 'node:assert/strict';
import test from 'node:test';
import { keepApart, standApart } from './apart.ts';
import { openWay, runsUnder, TREE_PORT } from './openWay.ts';
import { CARD_H, CARD_W, type LayoutPositionedNode } from './picture.ts';

const card = (id: string, x: number, y: number): LayoutPositionedNode => ({ id, x, y, width: CARD_W, height: CARD_H, primaryParentId: null, hasCycle: false });

/** Four cards at the corners of an area of 1000 by 800. */
const TREE = [card('A', 0, 0), card('B', 1000 - CARD_W, 0), card('C', 0, 800 - CARD_H), card('D', 1000 - CARD_W, 800 - CARD_H)];
const byId = new Map(TREE.map((n) => [n.id, n]));

test('a card among those of the tree goes to the side and to the height with the shortest arrows', () => {
  const carried = [card('X', 390, 300)];
  const to = (...ids: string[]) => standApart(TREE, carried, ids.map((id) => [byId.get(id)!, carried[0]] as const));
  assert.deepStrictEqual(to('A'), { x: -2 * CARD_W - 390, y: -300 });
  assert.deepStrictEqual(to('D'), { x: 1000 + CARD_W - 390, y: 800 - CARD_H - 300 });
  // Two arrows against one.
  assert.equal(to('A', 'B', 'D').x, 1000 + CARD_W - 390);
});

test('the arrow of a carried card goes between the rows of the tree when a card stands in its way', () => {
  // The card at the other end is A; B of its row is on the way from the right. A card far to the left makes that side the longer one.
  const tree = [...TREE, card('E', -2000, 0)];
  const carried = card('X', 390, 300);
  const { x, y } = standApart(tree, [carried], [[byId.get('A')!, carried]]);
  assert.equal(x, 1000 + CARD_W - 390);
  const there = { ...carried, x: carried.x + x, y: carried.y + y };
  const { line } = openWay(byId.get('A')!, there, TREE_PORT, [...tree, there], []);
  assert.deepStrictEqual(tree.filter((n) => n.id !== 'A' && runsUnder(line.points, n)), []);
});

test('a card beside the tree stays, on any side of it, and one that touches it or is far away does not', () => {
  for (const [x, y] of [[-CARD_W - 24, 300], [1024, 300], [390, -CARD_H - 36], [390, 836]]) {
    assert.deepStrictEqual(standApart(TREE, [card('X', x, y)], []), { x: 0, y: 0 }, `at ${x}, ${y}`);
  }
  for (const x of [1010, 1000 + 2 * CARD_W + 1]) {
    const carried = card('X', x, 0);
    assert.deepStrictEqual(standApart(TREE, [carried], [[byId.get('B')!, carried]]), { x: 1000 + CARD_W - x, y: 0 }, `at ${x}`);
  }
});

test('a tree that has grown pushes the carried cards straight on, also from above and below, and all that stands on that side', () => {
  const grown = [...TREE, card('E', 1024, 836), card('F', -CARD_W - 24, -CARD_H - 36)];
  const push = (n: LayoutPositionedNode, tree = grown, others: LayoutPositionedNode[] = []) => keepApart(TREE, tree, [n, ...others], [n]);
  for (const [x, y, dx, dy] of [
    [1100, 300, 1024 + 2 * CARD_W - 1100, 0],
    [-CARD_W - 50, 300, 50 - 24 - 2 * CARD_W, 0],
    [390, 850, 0, 836 + 2 * CARD_H - 850],
    [390, -CARD_H - 50, 0, 50 - 36 - 2 * CARD_H],
  ]) {
    const by = push(card('X', x, y))?.by;
    assert.deepStrictEqual(by, { x: dx, y: dy }, `at ${x}, ${y}`);
  }
  // Another carried card stands nearer, one more has been put into the tree.
  const { by, takes } = push(card('X', 1100, 300), grown, [card('Y', 1050, 0), card('Z', 500, 0)])!;
  assert.deepStrictEqual(by, { x: 1024 + 2 * CARD_W - 1050, y: 0 });
  assert.deepStrictEqual([1050 - CARD_W - 1, 1050 - CARD_W, 5000].map((x) => takes(card('Q', x, 9000))), [false, true, true]);
  assert.equal(push(card('X', 1100, 300), TREE), null);
});

test('a tree that has stood nowhere pushes only the steady cards, to the nearest side', () => {
  const [steady, dragged] = [card('X', 100, 0), card('Y', 0, 500)];
  const { by, takes } = keepApart([], [card('A', 0, 0)], [steady, dragged], [steady])!;
  assert.deepStrictEqual(by, { x: 0, y: -2 * CARD_H });
  assert.deepStrictEqual([steady, dragged].map(takes), [true, false]);
});
