import assert from 'node:assert/strict';
import test from 'node:test';
import type { TicketLink } from '../model';
import { NO_DRAGS, type Drags } from './regrow.ts';
import { changeWalk, countCycles, followBoard, openTree, readSource, type TaskTree, type TreeSource, type TreeSurroundings } from './taskTree.ts';
import { applyCardOffsets, dragCards, type CardOffsets } from './cardDrags.ts';
import type { LayoutPositionedNode } from './picture.ts';
import { layoutTicketGraph } from './ticketLayout.ts';
import { callTicket, closeTicket, folderIdOf, shownNodes } from './walk.ts';

const link = (from: string, to: string, extra: Partial<TicketLink> = {}): TicketLink => ({ from, to, strength: 'strong', direction: 'back', sections: ['RequiredReads'], mutual: false, ...extra });

/** Task 1 is T0010 over a row of three, task 2 is T0501 over T0502, task 3 is T0601. */
const TASKS: Record<number, string[]> = { 1: ['T0010', 'T0021', 'T0022', 'T0023'], 2: ['T0501', 'T0502'], 3: ['T0601'] };
const LINKS = [link('T0010', 'T0021'), link('T0010', 'T0022'), link('T0010', 'T0023'), link('T0501', 'T0502'), link('T0023', 'T0501'), link('T0502', 'T0601')];
const taskOf = (id: string) => Number(Object.keys(TASKS).find((taskId) => TASKS[Number(taskId)].includes(id)));

const sourceOf = (taskId: number, ids = TASKS[taskId], links = LINKS) => readSource(taskId, ids, links);
const around = (extra: Partial<TreeSurroundings> = {}): TreeSurroundings => ({ savedDrags: NO_DRAGS, taskOf, ...extra });
const start = openTree(sourceOf(1), NO_DRAGS);
/** The new ticket is the first of the row: all the rest of the row gets other places. */
const GROWN = sourceOf(1, [...TASKS[1], 'T0011'], [...LINKS, link('T0010', 'T0011')]);

const ownNodes = ({ layout, drags }: TaskTree) => applyCardOffsets(layout, drags.offsets).nodes;
const allNodes = (tree: TaskTree) => [...ownNodes(tree), ...shownNodes(tree.walk)];
const placeOf = (nodes: readonly LayoutPositionedNode[], id: string) => {
  const { x, y } = nodes.find((n) => n.id === id)!;
  return [Math.round(x), Math.round(y)];
};
const overlaps = (nodes: readonly LayoutPositionedNode[]) =>
  nodes.flatMap((a, i) => nodes.slice(i + 1).filter((b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height).map((b) => `${a.id} on ${b.id}`));

function dragOwn(tree: TaskTree, id: string, dx: number, dy: number): TaskTree {
  const [x, y] = placeOf(ownNodes(tree), id);
  const offsets = dragCards(ownNodes(tree), tree.drags.offsets, new Set([id]), id, { x: x + dx, y: y + dy });
  return { ...tree, drags: { ...tree.drags, offsets, byOwner: new Set([...tree.drags.byOwner, id]) } };
}
function call(tree: TaskTree, source: TreeSource, id: string, callerId: string): TaskTree {
  return changeWalk(tree, callTicket(tree.walk, { own: applyCardOffsets(tree.layout, tree.drags.offsets), links: source.links }, { id, taskId: taskOf(id), callerId }), source);
}
function dragCalled(tree: TaskTree, id: string, dx: number, dy: number): TaskTree {
  const offsets: CardOffsets = new Map(tree.walk.offsets).set(id, { dx, dy });
  return { ...tree, walk: { ...tree.walk, offsets } };
}

/** The transition as React may make it: more than once from the same tree. It gives the same, spoils nothing, and has nothing more to do after it. */
function follow(tree: TaskTree, source: TreeSource, surroundings = around()): TaskTree {
  const before = structuredClone(tree);
  const next = followBoard(tree, source, surroundings);
  assert.deepStrictEqual(followBoard(tree, source, surroundings), next);
  assert.deepStrictEqual(tree, before);
  assert.equal(followBoard(next, source, surroundings), next);
  return next;
}

test('a poll that has not changed the tickets of the task or their links leaves the same tree', () => {
  assert.equal(followBoard(start, sourceOf(1, [...TASKS[1]].reverse(), structuredClone(LINKS)), around()), start);
  assert.equal(followBoard(start, sourceOf(1, TASKS[1], [...LINKS, link('T0501', 'T0601'), link('T0021', 'T0601')]), around()), start);
});

test('a poll changes the tree: the card in sight stays, or most of the cards when nothing tells which are seen', () => {
  const most = follow(start, GROWN);
  assert.deepStrictEqual(most.layout.nodes.map((n) => n.id).sort(), ['T0010', 'T0011', 'T0021', 'T0022', 'T0023']);
  for (const id of ['T0021', 'T0022', 'T0023']) assert.deepStrictEqual(placeOf(ownNodes(most), id), placeOf(ownNodes(start), id));
  const seen = follow(start, GROWN, around({ isSeen: (n) => n.id === 'T0010' }));
  assert.deepStrictEqual(placeOf(ownNodes(seen), 'T0010'), placeOf(ownNodes(start), 'T0010'));
  assert.ok(placeOf(ownNodes(seen), 'T0021')[0] > placeOf(ownNodes(start), 'T0021')[0]);
  const less = follow(most, sourceOf(1));
  assert.deepStrictEqual(ownNodes(less).map((n) => [n.id, ...placeOf(ownNodes(less), n.id)]), ownNodes(start).map((n) => [n.id, ...placeOf(ownNodes(start), n.id)]));
});

test('a poll changes the links only: the tree is laid out anew', () => {
  const next = follow(start, sourceOf(1, TASKS[1], [...LINKS, link('T0021', 'T0023')]));
  assert.ok(placeOf(ownNodes(next), 'T0023')[1] > placeOf(ownNodes(next), 'T0021')[1]);
  assert.ok(next.layout.edges.some((edge) => edge.from === 'T0021' && edge.to === 'T0023'));
});

test('a poll changes the tree: a dragged card stays, and the drags are those on the canvas, not the saved ones', () => {
  const dragged = dragOwn(start, 'T0022', 70, 260);
  const saved: Drags = { ...NO_DRAGS, offsets: new Map([['T0022', { dx: -900, dy: 0 }]]), byOwner: new Set(['T0022']) };
  const next = follow(dragged, GROWN, around({ savedDrags: saved }));
  assert.deepStrictEqual(placeOf(ownNodes(next), 'T0022'), placeOf(ownNodes(dragged), 'T0022'));
  assert.deepStrictEqual([...next.drags.byOwner], ['T0022']);
});

test('a poll changes the tree: a called ticket steps aside, a dragged one stays and the tree keeps off it', () => {
  const called = call(start, sourceOf(1), 'T0501', 'T0023');
  // The row grows over the place of the called ticket.
  const wide = sourceOf(1, [...TASKS[1], 'T0024'], [...LINKS, link('T0010', 'T0024')]);
  assert.ok(overlaps([...ownNodes(follow(start, wide)), ...shownNodes(called.walk)]).length > 0, 'the case needs a covered ticket');
  const next = follow(called, wide);
  assert.deepStrictEqual(overlaps(allNodes(next)), []);
  assert.deepStrictEqual(next.walk.tickets.map((ticket) => ticket.id), ['T0501']);

  const laid = dragCalled(called, 'T0501', 30, 10);
  const kept = follow(laid, wide);
  assert.deepStrictEqual(placeOf(shownNodes(kept.walk), 'T0501'), placeOf(shownNodes(laid.walk), 'T0501'));
  assert.deepStrictEqual(overlaps(allNodes(kept)).filter((pair) => pair.includes('T0501')), []);
});

test('a poll changes the tree: a called ticket the owner has laid a card over is not driven away', () => {
  const called = call(start, sourceOf(1), 'T0501', 'T0023');
  const [[x, y], [atX, atY]] = [placeOf(shownNodes(called.walk), 'T0501'), placeOf(ownNodes(called), 'T0021')];
  const laid = dragOwn(called, 'T0021', x + 40 - atX, y + 20 - atY);
  const next = follow(laid, sourceOf(1, TASKS[1], [...LINKS, link('T0021', 'T0022')]));
  assert.deepStrictEqual(placeOf(shownNodes(next.walk), 'T0501'), [x, y]);
});

test('a poll changes the tree: a called ticket at the place a dragged card has left stays there', () => {
  const [x, y] = placeOf(ownNodes(start), 'T0023');
  const dragged = dragOwn(start, 'T0023', 0, 600);
  const walk = { ...start.walk, tickets: [{ id: 'T0501', taskId: 2, callerId: 'T0022', x, y }], folders: new Map([[2, { x, y: y - 140 }]]) };
  const next = follow({ ...dragged, walk }, sourceOf(1, TASKS[1], [...LINKS, link('T0021', 'T0022')]));
  assert.deepStrictEqual(placeOf(shownNodes(next.walk), 'T0501'), [x, y]);
});

test('another task is entered: its called ticket stays in its place, the former task becomes a folder', () => {
  const called = call(start, sourceOf(1), 'T0501', 'T0023');
  const next = follow(called, sourceOf(2));
  assert.equal(next.taskId, 2);
  assert.deepStrictEqual(next.layout.nodes.map((n) => n.id), TASKS[2]);
  assert.deepStrictEqual(placeOf(ownNodes(next), 'T0501'), placeOf(shownNodes(called.walk), 'T0501'));
  assert.deepStrictEqual([...next.walk.folders.keys()], [1]);
  assert.deepStrictEqual(next.walk.tickets.map((ticket) => ticket.id), ['T0023']);
  assert.deepStrictEqual(placeOf(shownNodes(next.walk), 'T0023'), placeOf(ownNodes(called), 'T0023'));
  assert.deepStrictEqual(overlaps(allNodes(next)), []);
  const back = follow(next, sourceOf(1));
  assert.deepStrictEqual([back.taskId, back.layout.nodes.length, [...back.walk.folders.keys()]], [1, 4, [2]]);
});

test('another task is entered: it gets its own saved drags, and the dragged cards of the former one stay where they were shown', () => {
  const called = dragOwn(call(start, sourceOf(1), 'T0501', 'T0023'), 'T0023', -30, 90);
  const saved: Drags = { ...NO_DRAGS, offsets: new Map([['T0501', { dx: -150, dy: 60 }]]), byOwner: new Set(['T0501']) };
  const next = follow(called, sourceOf(2), around({ savedDrags: saved }));
  assert.equal(next.drags, saved);
  assert.deepStrictEqual(placeOf(shownNodes(next.walk), 'T0023'), placeOf(ownNodes(called), 'T0023'));
  // Its card on the canvas is a dragged one now, and it has stayed there; the other one stands as far from it as the drag tells.
  assert.deepStrictEqual(placeOf(ownNodes(next), 'T0501'), placeOf(shownNodes(called.walk), 'T0501'));
  const [auto, now] = [openTree(sourceOf(2), saved), next].map((tree) => ['T0501', 'T0502'].map((id) => placeOf(ownNodes(tree), id)));
  assert.deepStrictEqual([now[1][0] - now[0][0], now[1][1] - now[0][1]], [auto[1][0] - auto[0][0], auto[1][1] - auto[0][1]]);
});

test('another task is entered: of its called tickets the one in sight keeps its place', () => {
  const twoLinks = [...LINKS, link('T0022', 'T0502')];
  const source = sourceOf(1, TASKS[1], twoLinks);
  const called = dragCalled(call(call(start, source, 'T0501', 'T0023'), source, 'T0502', 'T0022'), 'T0502', 400, 500);
  for (const id of ['T0501', 'T0502']) {
    const next = follow(called, sourceOf(2, TASKS[2], twoLinks), around({ isSeen: (n) => n.id === id }));
    const [[x, y], [wasX, wasY]] = [placeOf(ownNodes(next), id), placeOf(shownNodes(called.walk), id)];
    assert.ok(Math.hypot(x - wasX, y - wasY) < 1, `${id} has left its place`);
  }
});

test('a poll comes together with the entering: the task is entered with the tickets it has now', () => {
  const called = call(start, sourceOf(1), 'T0501', 'T0023');
  const next = follow(called, sourceOf(2, [...TASKS[2], 'T0503'], [...LINKS, link('T0501', 'T0503')]));
  assert.deepStrictEqual(next.layout.nodes.map((n) => n.id), ['T0501', 'T0502', 'T0503']);
  assert.deepStrictEqual(placeOf(ownNodes(next), 'T0501'), placeOf(shownNodes(called.walk), 'T0501'));
  assert.deepStrictEqual(overlaps(allNodes(next)), []);
});

test('a closed ticket takes along those left with no line to the tree', () => {
  const source = sourceOf(1);
  const called = call(call(call(start, source, 'T0501', 'T0023'), source, 'T0502', 'T0501'), source, 'T0601', 'T0502');
  assert.deepStrictEqual([...called.walk.folders.keys()], [2, 3]);
  const next = changeWalk(called, closeTicket(called.walk, 'T0502'), source);
  assert.deepStrictEqual(next.walk.tickets.map((ticket) => ticket.id), ['T0501']);
  assert.equal(next.walk.folders.has(3), false);
  assert.ok(shownNodes(next.walk).some((n) => n.id === folderIdOf(2)));
});

test('the cycles are counted as the layout counts them', () => {
  const links = [...LINKS, link('T0022', 'T0021', { direction: 'forward', mutual: true }), link('T0023', 'T0022', { direction: 'forward' }), link('T0601', 'T0023', { direction: 'forward', mutual: true })];
  assert.equal(countCycles(TASKS[1], links), 1);
  assert.equal(layoutTicketGraph(TASKS[1].map((id) => ({ id })), links).edges.filter((edge) => edge.kind === 'cycle').length, 1);
  assert.equal(countCycles([], links), 0);
});
