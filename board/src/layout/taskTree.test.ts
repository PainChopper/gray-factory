import assert from 'node:assert/strict';
import test from 'node:test';
import type { TicketLink } from '../model';
import { NO_DRAGS, type Drags } from './regrow.ts';
import { changeWalk, countCycles, followBoard, openTree, readSource, type TaskTree, type TreeSource, type TreeSurroundings } from './taskTree.ts';
import { applyCardOffsets, dragCards, type CardOffsets } from './cardDrags.ts';
import { CARD_H, CARD_W, type LayoutPositionedNode } from './picture.ts';
import { layoutTicketGraph } from './ticketLayout.ts';
import { callTicket, closeTicket, folderIdOf, hasShift, placeAnew, pressChip, shownNodes } from './walk.ts';

const link = (from: string, to: string, extra: Partial<TicketLink> = {}): TicketLink => ({ from, to, strength: 'strong', direction: 'back', sections: ['RequiredReads'], mutual: false, ...extra });

/**
 * Task 1 is T0010 over a row of three, task 2 is T0501 over T0502, task 3 is T0601. Task 4 is T0540 over a row of five:
 * opened round a card called from task 1, it is laid over that tree.
 */
const TASKS: Record<number, string[]> = {
  1: ['T0010', 'T0021', 'T0022', 'T0023'],
  2: ['T0501', 'T0502'],
  3: ['T0601'],
  4: ['T0540', 'T0541', 'T0542', 'T0543', 'T0544', 'T0545'],
};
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

/** Every ticket of task 1 is linked to task 4, and T0601 of task 3 to T0022. */
const WIDE_LINKS = [
  ...LINKS.slice(0, 3),
  ...TASKS[4].slice(1).map((id) => link('T0540', id)),
  ...TASKS[1].map((id) => link(id, 'T0540')),
  link('T0022', 'T0601'),
];
const wideSource = (taskId: number, extra: string[] = [], links = WIDE_LINKS) => sourceOf(taskId, [...TASKS[taskId], ...extra], links);
const OF_ONE = ['folder:1', ...TASKS[1], 'folder:3', 'T0601'];

/** T0540 and T0601 stand by the tree of task 1, one of its cards and T0601 have been dragged, and the folder of task 4 is double-clicked. */
function enterWide(extra?: Partial<TreeSurroundings>) {
  const source = wideSource(1);
  const called = dragCalled(dragOwn(call(call(start, source, 'T0540', 'T0022'), source, 'T0601', 'T0022'), 'T0021', -30, 70), 'T0601', -250, -30);
  return { called, entered: follow(called, wideSource(4), around(extra)) };
}

/** The widest straight strip between the tree and the other cards; below zero when their areas cross. */
function stripOf(tree: TaskTree, others = shownNodes(tree.walk)): number {
  const [a, b] = [ownNodes(tree), others].map((nodes) => ({
    left: Math.min(...nodes.map((n) => n.x)),
    right: Math.max(...nodes.map((n) => n.x + n.width)),
    top: Math.min(...nodes.map((n) => n.y)),
    bottom: Math.max(...nodes.map((n) => n.y + n.height)),
  }));
  return Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
}

/** How the cards stand to the first of them; one that is not there is left out. */
function formOf(nodes: readonly LayoutPositionedNode[], ids: readonly string[]) {
  const there = ids.filter((id) => nodes.some((n) => n.id === id)).map((id) => [id, ...placeOf(nodes, id)] as const);
  return there.map(([id, x, y]) => [id, x - there[0][1], y - there[0][2]]);
}

test('another task is entered and its tree comes over the former one: it opens round its card, and all the rest stands beside it in its order', () => {
  // Whatever is in sight at the double click.
  for (const seen of [undefined, 'T0540', 'nothing']) {
    const { called, entered } = enterWide({ isSeen: seen === undefined ? undefined : (n) => n.id === seen });
    const before = allNodes(called);
    assert.deepStrictEqual(placeOf(ownNodes(entered), 'T0540'), placeOf(before, 'T0540'));
    assert.ok(stripOf(entered, before.filter((n) => TASKS[1].includes(n.id))) < 0, 'the case needs two trees one over the other');
    assert.ok(stripOf(entered) >= CARD_W);
    assert.deepStrictEqual(overlaps(allNodes(entered)), []);
    const shown = shownNodes(entered.walk);
    assert.deepStrictEqual(shown.map((n) => n.id).sort(), [...OF_ONE].sort());
    assert.deepStrictEqual(formOf(shown, OF_ONE.slice(1)), formOf(before, OF_ONE.slice(1)));
  }
});

test('the way back: the former tree has the order it has been left with', () => {
  const { called, entered } = enterWide();
  const back = follow(entered, wideSource(1), around({ savedDrags: called.drags }));
  assert.deepStrictEqual(formOf(ownNodes(back), TASKS[1]), formOf(ownNodes(called), TASKS[1]));
  assert.deepStrictEqual(placeOf(ownNodes(back), 'T0010'), placeOf(shownNodes(entered.walk), 'T0010'));
  assert.ok(stripOf(back) > 0);
});

test('a poll makes the entered tree grow up to the rest: all that stands there goes on by as much as the tree has grown', () => {
  const { entered } = enterWide();
  const links = [...WIDE_LINKS, link('T0021', 'T0501')];
  const dragged = (id: string, dx: number, dy: number) => dragCalled(entered, id, dx, dy);
  const called = call(entered, wideSource(4, [], links), 'T0501', 'T0021');
  /** With how much nearer to the tree the owner has brought the rest: it gets its room again. */
  const cases: Record<string, [tree: TaskTree, nearer: number]> = {
    'nothing has changed since the switch': [entered, 0],
    'the last card of the row has been dragged a little': [dragged('T0021', -60, 40), 0],
    'a card has been dragged towards the tree': [dragged('T0023', 100, 0), 100],
    'a card has been dragged far down': [dragged('T0023', 0, 700), 0],
    'all the rest has been dragged': [OF_ONE.reduce((tree, id) => dragCalled(tree, id, 30, 50), entered), 30],
    'a ticket has been called next to the row': [called, 0],
    'a ticket has been called next to the row and dragged': [dragCalled(called, 'T0501', -30, 40), 0],
    'a card of the tree has been dragged behind the row': [dragOwn(entered, 'T0544', -1202, -350), 0],
  };
  // The row of the tree gets longer on both sides, and the rest is on the left.
  const more = ['T0550', 'T0551'];
  const grown = wideSource(4, more, [...links, ...more.map((id) => link('T0541', id))]);
  const leftOf = (tree: TaskTree) => Math.min(...ownNodes(tree).filter((n) => n.id !== 'T0544').map((n) => n.x));
  for (const [name, [tree, nearer]] of Object.entries(cases)) {
    const next = follow(tree, grown);
    const by = Math.round(leftOf(next) - leftOf(tree));
    assert.ok(by < -CARD_W && by > -2 * CARD_W, 'the case needs a tree that grows by about a card');
    const there = [...shownNodes(tree.walk).map((n) => n.id), ...tree.drags.byOwner];
    const shifts = there.map((id) => placeOf(allNodes(next), id).map((at, i) => at - placeOf(allNodes(tree), id)[i]));
    assert.deepStrictEqual(shifts, there.map(() => [by - nearer, 0]), name);
    assert.deepStrictEqual(overlaps(allNodes(next)), [], name);
  }
});

test('a poll makes the entered tree push the rest: what the owner has put on the other side of the tree stays, even if it is the most of it', () => {
  const { entered } = enterWide();
  const away = ['folder:1', 'T0010', 'T0021', 'T0022'];
  const tree = dragOwn(away.reduce((cur, id) => dragCalled(cur, id, 3000, 0), entered), 'T0544', 2000, 0);
  const more = ['T0550', 'T0551'];
  const next = follow(tree, wideSource(4, more, [...WIDE_LINKS, ...more.map((id) => link('T0541', id))]));
  const shiftOf = (id: string) => placeOf(allNodes(next), id)[0] - placeOf(allNodes(tree), id)[0];
  assert.deepStrictEqual([...away, 'T0544'].map(shiftOf), [0, 0, 0, 0, 0]);
  const shifts = ['T0023', 'folder:3', 'T0601'].map(shiftOf);
  assert.ok(shifts[0] < -CARD_W && shifts.every((by) => by === shifts[0]), String(shifts));
});

test('a poll makes the entered tree push the rest: a ticket called since on the other side is not taken for a dragged one', () => {
  const links = [...WIDE_LINKS, link('T0545', 'T0501')];
  const called = call(enterWide().entered, wideSource(4, [], links), 'T0501', 'T0545');
  const tickets = called.walk.tickets.map((ticket) => (ticket.id === 'T0501' ? { ...ticket, x: 900, y: 650 } : ticket));
  const tree = { ...called, walk: { ...called.walk, tickets, folders: new Map(called.walk.folders).set(2, { x: 900, y: 510 }) } };
  const more = ['T0550', 'T0551'];
  const next = follow(tree, wideSource(4, more, [...links, ...more.map((id) => link('T0541', id))]));
  assert.ok(placeOf(allNodes(next), 'T0010')[0] < placeOf(allNodes(tree), 'T0010')[0], 'the case needs a push');
  assert.equal(hasShift(next.walk), false);
});

test('Reset Layout after a poll that has pushed the rest: a card taken out of it goes back to its place among the others', () => {
  const { entered } = enterWide();
  const more = ['T0550', 'T0551'];
  const grown = wideSource(4, more, [...WIDE_LINKS, ...more.map((id) => link('T0541', id))]);
  const further = wideSource(4, [...more, 'T0552', 'T0553'], [...grown.links, link('T0541', 'T0552'), link('T0541', 'T0553')]);
  const cases: Record<string, TaskTree> = {
    'a card in the tree': dragCalled(entered, 'T0022', 1142, -115),
    'a card and a folder on the other side of the tree': dragCalled(dragCalled(entered, 'T0022', 3000, 0), 'folder:3', 3000, 0),
  };
  for (const [name, tree] of Object.entries(cases)) {
    let next = tree;
    for (const source of [grown, further]) {
      const before = next;
      next = follow(before, source);
      assert.ok(placeOf(allNodes(next), 'T0010')[0] < placeOf(allNodes(before), 'T0010')[0], 'the case needs a push');
      for (const id of tree.walk.offsets.keys()) assert.deepStrictEqual(placeOf(allNodes(next), id), placeOf(allNodes(tree), id), name);
      const reset = { ...next, drags: NO_DRAGS, walk: placeAnew(next.walk, { own: next.layout, links: source.links }) };
      assert.deepStrictEqual(formOf(shownNodes(reset.walk), OF_ONE), formOf(shownNodes(entered.walk), OF_ONE), name);
      assert.deepStrictEqual(overlaps(allNodes(reset)), [], name);
    }
  }
});

test('a poll makes the entered tree push the rest also when it takes a card away from its dragged parent behind the rest', () => {
  const { entered } = enterWide();
  const links = [...WIDE_LINKS, link('T0541', 'T0560')];
  const tree = follow(dragOwn(entered, 'T0541', -2000, 0), wideSource(4, ['T0560'], links));
  const restLeft = placeOf(allNodes(tree), 'T0601')[0];
  assert.ok(placeOf(ownNodes(tree), 'T0560')[0] < restLeft, 'the case needs the new card by its parent');
  const next = follow(tree, wideSource(4, ['T0560', 'T0550', 'T0551', 'T0552'], [...links, ...['T0560', 'T0550', 'T0551', 'T0552'].map((id) => link('T0542', id))]));
  const left = Math.min(...ownNodes(next).filter((n) => n.id !== 'T0541').map((n) => Math.round(n.x)));
  assert.ok(left > restLeft && left < placeOf(allNodes(tree), 'T0023')[0] + CARD_W, 'the case needs the card back in a tree that grows up to the rest');
  assert.equal(left - CARD_W - placeOf(allNodes(next), 'T0023')[0], CARD_W);
  assert.deepStrictEqual(formOf(shownNodes(next.walk), OF_ONE), formOf(shownNodes(tree.walk), OF_ONE));
});

test('a poll brings a ticket without links into a tree whose cards have all been dragged: the rest makes room for it', () => {
  const links = [...LINKS.slice(0, 3), link('T0010', 'T0601')];
  const entered = follow(call(start, sourceOf(1, TASKS[1], links), 'T0601', 'T0010'), sourceOf(3, TASKS[3], links));
  const alone = sourceOf(3, [...TASKS[3], 'T0602'], links);
  for (const [dx, dy] of [[-40, 0], [0, 300], [700, 0]]) {
    const tree = dragOwn(entered, 'T0601', dx, dy);
    const next = follow(tree, alone);
    const rest = ['folder:1', 'T0010'];
    assert.deepStrictEqual(placeOf(ownNodes(next), 'T0602'), placeOf(shownNodes(tree.walk), 'T0010'), 'the case needs it to come onto the rest');
    assert.deepStrictEqual(overlaps(allNodes(next)), [], `dragged by ${dx}, ${dy}`);
    assert.deepStrictEqual(formOf(shownNodes(next.walk), rest), formOf(shownNodes(tree.walk), rest));
  }
});

test('a ticket of the rest is closed and called again: it is like any other then, and a poll that covers it calls it again', () => {
  const { entered } = enterWide();
  const source = wideSource(4);
  const again = call(changeWalk(entered, closeTicket(entered.walk, 'T0601'), source), source, 'T0601', 'T0022');
  const grown = wideSource(4, ['T0550'], [...WIDE_LINKS, link('T0540', 'T0550')]);
  // It is where the new one will come.
  const [x, y] = placeOf(ownNodes(follow(again, grown)), 'T0550');
  const tickets = again.walk.tickets.map((ticket) => (ticket.id === 'T0601' ? { ...ticket, x, y } : ticket));
  const next = follow({ ...again, walk: { ...again.walk, tickets } }, grown);
  assert.deepStrictEqual(overlaps(allNodes(next)), []);
  const rest = OF_ONE.slice(0, 5);
  assert.deepStrictEqual(rest.map((id) => placeOf(allNodes(next), id)), rest.map((id) => placeOf(allNodes(again), id)));
});

test('a poll makes the entered tree cover a ticket called since: that one is called again, and the ticket of the same task among the rest stays', () => {
  const links = [...WIDE_LINKS, link('T0022', 'T0501'), link('T0545', 'T0502')];
  const called = call(call(start, wideSource(1, [], links), 'T0540', 'T0022'), wideSource(1, [], links), 'T0501', 'T0022');
  const entered = call(follow(called, wideSource(4, [], links)), wideSource(4, [], links), 'T0502', 'T0545');
  const grown = wideSource(4, ['T0550'], [...links, link('T0540', 'T0550')]);
  // The called ticket is where the new one will come.
  const [x, y] = placeOf(ownNodes(follow(entered, grown)), 'T0550');
  const tickets = entered.walk.tickets.map((ticket) => (ticket.id === 'T0502' ? { ...ticket, x, y } : ticket));
  const next = follow({ ...entered, walk: { ...entered.walk, tickets } }, grown);
  assert.ok(String(placeOf(shownNodes(next.walk), 'T0502')) !== String([x, y]));
  const rest = [...TASKS[1], 'folder:2', 'T0501'];
  assert.deepStrictEqual(formOf(shownNodes(next.walk), rest), formOf(shownNodes(entered.walk), rest));
  assert.deepStrictEqual(overlaps(allNodes(next)), []);
});

test('Reset Layout after the switch: the rest is beside the tree again in the order it had, and a ticket called since is called anew', () => {
  const { entered } = enterWide();
  const source = wideSource(4, [], [...WIDE_LINKS, link('T0545', 'T0502')]);
  const ground = { own: entered.layout, links: source.links };
  const pressed = changeWalk(entered, pressChip(entered.walk, ground, { id: 'T0502', taskId: 2, callerId: 'T0545' }), source);
  // A card of the rest goes into the tree, and a card of the tree into the rest.
  const [[x, y], [atX, atY]] = [placeOf(ownNodes(entered), 'T0543'), placeOf(shownNodes(entered.walk), 'T0022')];
  const mixed = dragCalled(dragOwn(pressed, 'T0541', atX - x, atY - y), 'T0022', x - atX, y + CARD_H + 60 - atY);
  const reset = { ...mixed, drags: NO_DRAGS, walk: placeAnew(mixed.walk, ground) };
  assert.deepStrictEqual(allNodes(reset).map((n) => [n.id, ...placeOf(allNodes(reset), n.id)]).sort(), allNodes(pressed).map((n) => [n.id, ...placeOf(allNodes(pressed), n.id)]).sort());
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
