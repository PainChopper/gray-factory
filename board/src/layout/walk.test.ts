import assert from 'node:assert/strict';
import test from 'node:test';
import type { TicketLink } from '../model';
import { pathPoints } from './edgeHit.ts';
import { applyCardOffsets, branchIds, dragCards, layoutTicketGraph, moveLayout, type CardOffsets, type LayoutPositionedNode } from './ticketLayout.ts';
import { regrowTree } from './regrow.ts';
import {
  addWalk,
  callTicket,
  closeStrays,
  closeTask,
  closeTicket,
  folderIdOf,
  foldTask,
  growTree,
  hasShift,
  NO_WALK,
  placeAnew,
  stepAside,
  taskTree,
  unfoldTask,
  withoutStrays,
  walkLinks,
  type Ground,
  type Side,
  type Walk,
} from './walk.ts';

function link(from: string, to: string, extra: Partial<TicketLink> = {}): TicketLink {
  return { from, to, strength: 'strong', direction: 'back', sections: ['RequiredReads'], mutual: false, ...extra };
}

const OWN = ['T0090', 'T0101', 'T0102', 'T0103', 'T0104'];
/** T0090 over a row of four: the cards of the middle have neighbours on both sides. */
const OWN_LINKS = OWN.slice(1).map((id) => link('T0090', id));
const own = layoutTicketGraph(OWN.map((id) => ({ id })), OWN_LINKS);

/** Calls `id` of the task `taskId` from the chip of `callerId`. */
function call(walk: Walk, id: string, taskId: number, callerId: string, side: Side, tree = own): Walk {
  return callTicket(walk, { own: tree, links: OWN_LINKS }, { id, taskId, callerId, side });
}

function draw(walk: Walk, links: TicketLink[] = [], tree = own) {
  return addWalk(tree, walk, walkLinks(OWN, walk, [...OWN_LINKS, ...links]));
}

function nodeOf(nodes: readonly LayoutPositionedNode[], id: string): LayoutPositionedNode {
  return nodes.find((n) => n.id === id)!;
}

/** Drags the branch of `id`, or the card alone. */
function dragBy(nodes: readonly LayoutPositionedNode[], offsets: CardOffsets, id: string, dx: number, dy: number, withBranch = true): CardOffsets {
  const { x, y } = nodeOf(nodes, id);
  return dragCards(nodes, offsets, withBranch ? branchIds(nodes, id) : new Set([id]), id, { x: x + dx, y: y + dy });
}

function assertApart(nodes: readonly LayoutPositionedNode[]): void {
  nodes.forEach((a, i) => {
    for (const b of nodes.slice(i + 1)) {
      const apart = a.x + a.width < b.x || b.x + b.width < a.x || a.y + a.height < b.y || b.y + b.height < a.y;
      assert.ok(apart, `${a.id} and ${b.id} overlap`);
    }
  });
}

for (const [side, chip] of [['left', 'relies on'], ['right', 'is relied on by']] as const) {
  test(`what the caller ${chip} stands on its ${side} at the same height, with the folder right above`, () => {
    const { nodes } = draw(call(NO_WALK, 'T0050', 7, 'T0090', side));
    const [caller, card, folder] = ['T0090', 'T0050', 'folder:7'].map((id) => nodeOf(nodes, id));
    assert.equal(card.y, caller.y);
    assert.ok(side === 'left' ? card.x + card.width < caller.x : card.x > caller.x + caller.width);
    assert.equal(folder.x, card.x);
    assert.ok(folder.y + folder.height < card.y);
    assertApart(nodes);
  });
}

test('from the middle of a wide row a called ticket goes to the edge of the tree at the same height', () => {
  const result = draw(call(call(NO_WALK, 'T0050', 7, 'T0102', 'left'), 'T0200', 8, 'T0102', 'right'));
  const { nodes } = result;
  const row = OWN.slice(1).map((id) => nodeOf(nodes, id));
  const [left, right] = ['T0050', 'T0200'].map((id) => nodeOf(nodes, id));
  assert.deepStrictEqual([left.y, right.y], [row[0].y, row[0].y]);
  assert.ok(left.x + left.width < Math.min(...row.map((n) => n.x)));
  assert.ok(right.x > Math.max(...row.map((n) => n.x + n.width)));
  assert.ok(result.left < left.x && right.x + right.width < result.left + result.width, 'the canvas takes in both');
});

/** The cards that lie over a line of the picture between its ends, by the points of the line. */
function hiddenLines({ nodes, edges }: ReturnType<typeof draw>): string[] {
  return edges.flatMap(({ id, from, to, path }) => {
    const line = pathPoints(path);
    return nodes
      .filter((n) => n.id !== from && n.id !== to && line.some((x, i) => i % 2 === 0 && x > n.x + 5 && x < n.x + n.width - 5 && line[i + 1] > n.y + 5 && line[i + 1] < n.y + n.height - 5))
      .map((n) => `${id} under ${n.id}`);
  });
}

test('the arrow of a called ticket is in sight from end to end: past the neighbours of the caller and past the folders', () => {
  const chains: [string, number, string, Side][][] = [
    [['T0050', 7, 'T0102', 'left']],
    [['T0200', 8, 'T0103', 'right']],
    [['T0050', 7, 'T0102', 'left'], ['T0060', 8, 'T0050', 'right']],
    [['T0050', 7, 'T0104', 'left'], ['T0060', 8, 'T0104', 'right'], ['T0070', 9, 'T0060', 'left']],
    [['T0050', 7, 'T0090', 'left'], ['T0051', 7, 'T0102', 'left'], ['T0060', 8, 'T0051', 'right'], ['T0070', 9, 'T0060', 'left']],
  ];
  for (const chain of chains) {
    const links = chain.map(([id, , caller, side]) => (side === 'left' ? link(id, caller) : link(caller, id)));
    const walk = chain.reduce(
      (cur, [id, taskId, callerId, side]) => callTicket(cur, { own, links: [...OWN_LINKS, ...links] }, { id, taskId, callerId, side }),
      NO_WALK,
    );
    const picture = draw(walk, links);
    assert.deepStrictEqual(hiddenLines(picture), [], chain.map(([id]) => id).join(' '));
    assert.deepStrictEqual(picture.nodes.slice(0, OWN.length), own.nodes);
    assertApart(picture.nodes);
  }
});

test('an arrow that turns leaves a card at its bottom and comes in at its top, as all links of a tree do', () => {
  for (const [id, callerId, side] of [['T0050', 'T0102', 'left'], ['T0200', 'T0103', 'right']] as const) {
    const [from, to] = side === 'left' ? [id, callerId] : [callerId, id];
    const links = [link(from, to)];
    const walk = callTicket(NO_WALK, { own, links: [...OWN_LINKS, ...links] }, { id, taskId: 7, callerId, side });
    const { nodes, edges } = draw(walk, links);
    const line = pathPoints(edges.find((e) => e.from === from && e.to === to)!.path);
    const card = nodeOf(nodes, callerId);
    const [x, y] = side === 'left' ? line.slice(-2) : line;
    assert.deepStrictEqual([x, y], [card.x + card.width / 2, side === 'left' ? card.y : card.y + card.height]);
  }
});

test('the second ticket of a task goes under the first, a ticket of another task to a free place on the same side', () => {
  const first = call(NO_WALK, 'T0050', 7, 'T0101', 'left');
  const { nodes } = draw(call(call(first, 'T0051', 7, 'T0104', 'right'), 'T0060', 8, 'T0101', 'left'));
  const [top, second, other] = ['T0050', 'T0051', 'T0060'].map((id) => nodeOf(nodes, id));
  assert.equal(nodes.filter((n) => n.id.startsWith('folder:')).length, 2);
  assert.equal(second.x, top.x);
  assert.ok(second.y > top.y + top.height && second.y < top.y + 2 * top.height);
  assert.ok(other.x + other.width < nodeOf(nodes, 'T0101').x);
  assertApart(nodes);
});

test('with the folder of another task under the first ticket, the second one stands beside the first', () => {
  const below = call(call(NO_WALK, 'T0060', 8, 'T0101', 'left'), 'T0050', 7, 'T0101', 'left');
  const { nodes } = draw(call(below, 'T0051', 7, 'T0101', 'left'));
  const [first, second, other] = ['T0050', 'T0051', 'folder:8'].map((id) => nodeOf(nodes, id));
  assert.ok(first.x === other.x && first.y < other.y);
  assert.equal(second.y, first.y);
  assert.ok(second.x < first.x);
  assertApart(nodes);
});

test('a second ticket does not go right under a ticket of another task to have its arrow in sight', () => {
  const links = [link('T0050', 'T0090'), link('T0060', 'T0101'), link('T0051', 'T0101')];
  const walk = ([['T0050', 7, 'T0090'], ['T0060', 8, 'T0101'], ['T0051', 7, 'T0101']] as const).reduce(
    (cur, [id, taskId, callerId]) => callTicket(cur, { own, links: [...OWN_LINKS, ...links] }, { id, taskId, callerId, side: 'left' }),
    NO_WALK,
  );
  const { nodes } = draw(walk, links);
  const second = nodeOf(nodes, 'T0051');
  for (const n of ['folder:8', 'T0060'].map((id) => nodeOf(nodes, id))) {
    const over = n.x < second.x + second.width && n.x + n.width > second.x && n.y < second.y;
    assert.ok(!over || second.y - n.y - n.height >= 80, `right under ${n.id}`);
  }
});

test('a call avoids the cards where the owner has put them', () => {
  const place = nodeOf(draw(call(NO_WALK, 'T0050', 7, 'T0090', 'left')).nodes, 'T0050');
  const from = nodeOf(own.nodes, 'T0104');
  const dragged = applyCardOffsets(own, new Map([['T0104', { dx: place.x - from.x, dy: place.y - from.y }]]));
  const { nodes } = draw(call(NO_WALK, 'T0050', 7, 'T0090', 'left', dragged), [], dragged);
  assertApart(nodes);

  const first = call(NO_WALK, 'T0060', 8, 'T0101', 'right');
  const offsets = new Map([['T0060', { dx: place.x - first.tickets[0].x, dy: place.y - first.tickets[0].y }]]);
  assertApart(draw(call({ ...first, offsets }, 'T0050', 7, 'T0090', 'left')).nodes);
});

test('a folder leaves with its last ticket or by its button, the drags are forgotten and the rest stays', () => {
  const both = call(call(call(NO_WALK, 'T0050', 7, 'T0090', 'left'), 'T0051', 7, 'T0090', 'left'), 'T0060', 8, 'T0090', 'right');
  const offsets = new Map(['T0050', 'folder:7', 'folder:8'].map((id) => [id, { dx: -500, dy: 40 }]));
  const walk = { ...both, offsets };
  const one = closeTicket(walk, 'T0050');
  assert.deepStrictEqual([...one.folders.keys()], [7, 8]);
  assert.deepStrictEqual([...one.offsets.keys()], ['folder:7', 'folder:8']);
  assert.deepStrictEqual(one.tickets, both.tickets.slice(1));
  for (const none of [closeTicket(one, 'T0051'), closeTask(walk, 7)]) {
    assert.deepStrictEqual([...none.folders.keys()], [8]);
    assert.deepStrictEqual([...none.offsets.keys()], ['folder:8']);
    assert.deepStrictEqual(none.tickets, both.tickets.slice(2));
  }
  assert.equal(draw(closeTask(closeTask(walk, 7), 8)), own);
});

test('Reset Layout places everything anew in the order of the calls, round the cards of the tree', () => {
  const calls = (tree: typeof own) => call(call(NO_WALK, 'T0050', 7, 'T0090', 'left', tree), 'T0060', 8, 'T0050', 'left', tree);
  const dragged = applyCardOffsets(own, new Map([['T0090', { dx: -900, dy: -300 }]]));
  const walk = { ...calls(dragged), offsets: new Map([['T0060', { dx: 5, dy: 0 }]]) };
  assert.ok(hasShift(walk));
  const reset = placeAnew(walk, { own, links: OWN_LINKS });
  assert.ok(!hasShift(reset));
  assert.deepStrictEqual(reset, calls(own));
});

/** The tree of the task after new tickets, each with its parent. T0090 keeps its place. */
function grownBy(added: [string, string][]): Ground {
  const links = [...OWN_LINKS, ...added.map(([id, parent]) => link(parent, id))];
  const next = layoutTicketGraph([...OWN, ...added.map(([id]) => id)].map((id) => ({ id })), links);
  const [from, to] = [next, own].map(({ nodes }) => nodeOf(nodes, 'T0090'));
  return { own: moveLayout(next, { x: to.x - from.x, y: to.y - from.y }), links };
}

const withLinks = (ground: Ground, ...links: TicketLink[]): Ground => ({ ...ground, links: [...ground.links, ...links] });

test('a tree that has grown onto a called card, its folder or its arrow has the task called again, and otherwise nothing moves', () => {
  const calls: [string, string, Side, [string, string][]][] = [
    // The row grows onto the called card.
    ['T0050', 'T0101', 'left', [['T0105', 'T0090'], ['T0106', 'T0101'], ['T0107', 'T0101']]],
    // The row grows onto the arrow alone.
    ['T0200', 'T0104', 'right', [['T0105', 'T0090'], ['T0106', 'T0101'], ['T0107', 'T0102']]],
  ];
  for (const [id, callerId, side, added] of calls) {
    const arrow = side === 'left' ? link(id, callerId) : link(callerId, id);
    const one = { id, taskId: 7, callerId, side };
    const walk = callTicket(NO_WALK, withLinks({ own, links: OWN_LINKS }, arrow), one);
    assert.equal(stepAside(walk, withLinks({ own, links: OWN_LINKS }, arrow)), walk);
    const ground = withLinks(grownBy(added), arrow);
    const picture = (cur: Walk) => addWalk(ground.own, cur, walkLinks(ground.own.nodes.map((n) => n.id), cur, ground.links));
    const aside = stepAside(walk, ground);
    assert.deepStrictEqual(aside, callTicket(NO_WALK, ground, one));
    assert.deepStrictEqual(hiddenLines(picture(aside)), []);
    assertApart(picture(aside).nodes);
    const touched = { ...walk, offsets: new Map([[id, { dx: 3, dy: 0 }]]) };
    assert.deepStrictEqual(nodeOf(picture(stepAside(touched, ground)).nodes, id), nodeOf(picture(touched).nodes, id));
  }
});

test('a folder the tree has grown onto takes its ticket along, and a new place that is no better is not taken', () => {
  const walk = call(NO_WALK, 'T0050', 7, 'T0104', 'right');
  const folder = nodeOf(draw(walk).nodes, 'folder:7');
  const corner = { ...folder, id: 'T0105', x: folder.x - folder.width + 20, y: folder.y - 60 };
  const ground = { own: { ...own, nodes: [...own.nodes, corner] }, links: OWN_LINKS };
  const { nodes } = addWalk(ground.own, stepAside(walk, ground), walkLinks(OWN, walk, OWN_LINKS));
  assertApart(nodes);
  assert.equal(nodeOf(nodes, 'T0050').y - nodeOf(nodes, 'folder:7').y, nodeOf(draw(walk).nodes, 'T0050').y - folder.y);

  // T0688 has the second of its arrows hidden wherever it stands.
  const ids = ['T0674', 'T0675', 'T0682', 'T0690', 'T0691', 'T0692', 'T0694'];
  const pairs = [['T0674', 'T0675'], ['T0674', 'T0682'], ['T0675', 'T0682'], ['T0675', 'T0688'], ['T0688', 'T0691'], ['T0688', 'T0694'], ['T0691', 'T0694']];
  const links = pairs.map(([from, to]) => link(from, to));
  const treeOf = (count: number) => layoutTicketGraph(ids.slice(0, count).map((id) => ({ id })), links);
  let tree = { layout: treeOf(2), offsets: new Map() as CardOffsets };
  let cur = callTicket(NO_WALK, { own: tree.layout, links }, { id: 'T0688', taskId: 36, callerId: 'T0675', side: 'right' });
  for (let count = 3; count <= ids.length; count++) {
    tree = regrowTree(tree, treeOf(count), [], () => false);
    const next = stepAside(cur, { own: tree.layout, links });
    if (count === ids.length) assert.equal(next, cur);
    cur = next;
  }
});

test('what the owner has laid over a called card does not drive it away, and a dragged folder has its other tickets called to it', () => {
  const ground = grownBy([['T0105', 'T0090'], ['T0106', 'T0101'], ['T0107', 'T0101']]);
  const walk = call(call(NO_WALK, 'T0050', 7, 'T0101', 'left'), 'T0051', 7, 'T0101', 'left');
  assert.equal(stepAside(walk, ground, [...ground.own.nodes, ...draw(walk).nodes.slice(OWN.length)]), walk);
  const dragged = { ...walk, offsets: new Map([['folder:7', { dx: -900, dy: 0 }]]) };
  const { nodes } = addWalk(ground.own, stepAside(dragged, ground), walkLinks(OWN, dragged, ground.links));
  assert.deepStrictEqual(nodeOf(nodes, 'folder:7'), nodeOf(draw(dragged).nodes, 'folder:7'));
  assert.equal(nodeOf(nodes, 'T0050').x, nodeOf(nodes, 'folder:7').x);
  assertApart(nodes);
});

test('a new link that repeats a path is not drawn, and the links of the tree stay whatever the called tickets add', () => {
  const walk = call(call(NO_WALK, 'T0050', 7, 'T0090', 'left'), 'T0051', 7, 'T0090', 'left');
  // T0050 -> T0090 repeats the path through T0051; T0090 -> T0101 has now a way through T0095 as well.
  const between = call(walk, 'T0095', 8, 'T0101', 'left');
  const result = draw(between, [link('T0050', 'T0051'), link('T0051', 'T0090'), link('T0050', 'T0090'), link('T0090', 'T0095'), link('T0095', 'T0101')]);
  const added = result.edges.filter((e) => e.kind === 'tree' && !own.edges.some((o) => o.id === e.id)).map((e) => e.id);
  assert.deepStrictEqual(added.sort(), ['T0050->T0051:tree', 'T0051->T0090:tree', 'T0090->T0095:tree', 'T0095->T0101:tree']);
  assert.deepStrictEqual(result.edges.filter((e) => own.edges.some((o) => o.id === e.id)), own.edges);
});

test('a link at the same height goes from side to side, and the folder is tied to the tickets without a parent of their task', () => {
  const walk = call(call(NO_WALK, 'T0050', 7, 'T0090', 'left'), 'T0051', 7, 'T0090', 'left');
  const { nodes, edges } = draw(walk, [link('T0050', 'T0090'), link('T0050', 'T0051')]);
  const [card, caller] = ['T0050', 'T0090'].map((id) => nodeOf(nodes, id));
  const [x1, y1, , , , , x2, y2] = edges.find((e) => e.id === 'T0050->T0090:tree')!.path.match(/-?[\d.]+/g)!.map(Number);
  assert.deepStrictEqual([x1, x2, y1], [card.x + card.width, caller.x, y2]);
  assert.deepStrictEqual(edges.filter((e) => e.kind === 'folder').map((e) => e.to), ['T0050']);
  const free = draw(walk, [link('T0050', 'T0090')]);
  assert.deepStrictEqual(free.edges.filter((e) => e.kind === 'folder').map((e) => e.to), ['T0050', 'T0051']);
});

test('a drag of a folder moves it alone, with Shift together with its tickets', () => {
  const walk = call(call(NO_WALK, 'T0050', 7, 'T0090', 'left'), 'T0051', 7, 'T0090', 'left');
  const { nodes } = draw(walk, [link('T0050', 'T0051'), link('T0051', 'T0090')]);
  assert.deepStrictEqual([...dragBy(nodes, walk.offsets, 'folder:7', 30, 10, false).keys()], ['folder:7']);
  assert.deepStrictEqual([...dragBy(nodes, walk.offsets, 'folder:7', 30, 10).keys()], ['folder:7', 'T0050', 'T0051']);
});

/** Task 7: T0050 over T0051 and T0052, and T0053 under the first of them. Task 8 is a row of five on its own. */
const SEVEN = ['T0050', 'T0051', 'T0052', 'T0053'];
const SEVEN_LINKS = [link('T0050', 'T0051'), link('T0050', 'T0052'), link('T0051', 'T0053')];
const seven = taskTree(SEVEN, SEVEN_LINKS);
const EIGHT = ['T0060', 'T0061', 'T0062', 'T0063'];
const eight = taskTree(EIGHT, []);

function unfold(walk: Walk, taskId = 7, tree = seven, base = own): Walk {
  return unfoldTask(walk, base.nodes, taskId, tree);
}

/** Every node but those of the given task: what must stay when that task unfolds or folds. */
function others(nodes: readonly LayoutPositionedNode[], taskId: number, ids: readonly string[]) {
  return nodes.filter((n) => n.id !== folderIdOf(taskId) && !ids.includes(n.id)).map(({ id, x, y }) => ({ id, x, y }));
}

/** How far each of the nodes stands from its place in the layout of the task: one shift for a whole tree. */
function shiftsFrom(tree: typeof seven, nodes: readonly LayoutPositionedNode[]): Set<string> {
  return new Set(tree.layout.nodes.map((n) => `${(nodeOf(nodes, n.id).x - n.x).toFixed(3)} ${(nodeOf(nodes, n.id).y - n.y).toFixed(3)}`));
}

test('an unfolded task is the tree it has when it is selected, with the folder over its top', () => {
  const walk = call(NO_WALK, 'T0051', 7, 'T0090', 'left');
  const { nodes, edges } = draw(unfold(walk), SEVEN_LINKS);
  assert.equal(shiftsFrom(seven, nodes).size, 1);
  const [folder, top] = ['folder:7', 'T0050'].map((id) => nodeOf(nodes, id));
  assert.equal(folder.x, top.x);
  assert.ok(folder.y + folder.height < top.y);
  const shape = (path: string) => path.replace(/[\d.e+-]+/g, '#');
  const drawn = edges.filter((e) => SEVEN.includes(e.to) && e.kind === 'tree');
  assert.deepStrictEqual(drawn.map((e) => [e.id, shape(e.path)]), seven.layout.edges.map((e) => [e.id, shape(e.path)]));
  assert.deepStrictEqual(edges.filter((e) => e.kind === 'folder').map((e) => e.to), ['T0050']);
  assert.deepStrictEqual(others(nodes, 7, SEVEN), others(draw(walk).nodes, 7, SEVEN));
  assertApart(nodes);
});

test('a tree is put as a whole on the nearest free place: at once under its folder when nothing is in the way', () => {
  const alone = call(NO_WALK, 'T0051', 7, 'T0104', 'right');
  const chain = taskTree(['T0051', 'T0053'], SEVEN_LINKS);
  const at = nodeOf(draw(alone).nodes, 'folder:7');
  const free = nodeOf(draw(unfold(alone, 7, chain)).nodes, 'folder:7');
  assert.deepStrictEqual([free.x, free.y], [at.x, at.y]);

  const crowded = call(call(alone, 'T0060', 8, 'T0104', 'right'), 'T0070', 9, 'T0104', 'right');
  const { nodes } = draw(unfold(unfold(crowded), 8, eight));
  assert.equal(shiftsFrom(seven, nodes).size, 1);
  assert.equal(shiftsFrom(eight, nodes).size, 1);
  const still = [...OWN, 'folder:9', 'T0070'].map((id) => nodeOf(nodes, id));
  assert.deepStrictEqual(still, [...OWN, 'folder:9', 'T0070'].map((id) => nodeOf(draw(crowded).nodes, id)));
  assertApart(nodes);
});

test('what the owner has dragged stays when its task unfolds, and the links reach it', () => {
  const walk = call(call(NO_WALK, 'T0051', 7, 'T0090', 'left'), 'T0052', 7, 'T0090', 'left');
  for (const id of ['T0052', 'folder:7']) {
    const dragged = { ...walk, offsets: new Map([[id, { dx: -70, dy: 31 }]]) };
    const before = nodeOf(draw(dragged).nodes, id);
    const { nodes, edges } = draw(unfold(dragged), SEVEN_LINKS);
    const after = nodeOf(nodes, id);
    assert.deepStrictEqual([after.x, after.y].map(Math.round), [before.x, before.y].map(Math.round));
    assertApart(nodes);
    const to = nodeOf(nodes, 'T0052');
    const end = edges.find((e) => e.id === 'T0050->T0052:tree')!.path.match(/-?[\d.]+/g)!.slice(-2).map(Number);
    assert.deepStrictEqual(end.map(Math.round), [to.x + to.width / 2, to.y].map(Math.round));
  }
});

test('the tree of a dragged folder unfolds on a free place, not where the drag would carry it', () => {
  const walk = call(NO_WALK, 'T0051', 7, 'T0104', 'right');
  const { nodes } = draw(unfold({ ...walk, offsets: new Map([['folder:7', { dx: -700, dy: -300 }]]) }));
  assert.equal(shiftsFrom(seven, nodes).size, 1);
  assertApart(nodes);
});

test('folding leaves the called tickets at their former places and forgets the drags of the task', () => {
  const other = call(NO_WALK, 'T0060', 8, 'T0090', 'right');
  const walk = call(call(other, 'T0051', 7, 'T0090', 'left'), 'T0052', 7, 'T0090', 'left');
  const kept: [string, { dx: number; dy: number }] = ['T0060', { dx: 9, dy: 9 }];
  const offsets = new Map([kept, ['T0053', { dx: 400, dy: 900 }], ['folder:7', { dx: 1, dy: 2 }]]);
  const folded = foldTask({ ...unfold(walk), offsets }, own.nodes, 7);
  assert.deepStrictEqual(folded, { ...walk, offsets: new Map([kept]) });
});

test('a folded task steps to the nearest free place when its former one is taken, what its tickets have called stays', () => {
  const walk = call(NO_WALK, 'T0051', 7, 'T0090', 'left');
  const open = call(unfold(walk), 'T0060', 8, 'T0053', 'left');
  const place = nodeOf(draw(walk).nodes, 'T0051');
  const dragged = applyCardOffsets(own, new Map([['T0104', { dx: place.x - nodeOf(own.nodes, 'T0104').x, dy: place.y - nodeOf(own.nodes, 'T0104').y }]]));
  const { nodes } = draw(foldTask(open, dragged.nodes, 7), [], dragged);
  assertApart(nodes);
  assert.deepStrictEqual(others(nodes, 7, SEVEN), others(draw(open, [], dragged).nodes, 7, SEVEN));
  assert.ok(!nodes.some((n) => n.id === 'T0053'));
});

test('an unfolded task closes as a whole by the cross, and when it folds without a called ticket', () => {
  const walk = unfold(call(NO_WALK, 'T0051', 7, 'T0090', 'left'));
  assert.ok(walk.trees.has(7));
  const dragged = { ...walk, offsets: new Map([['T0053', { dx: 5, dy: 5 }]]) };
  assert.deepStrictEqual(closeTask(dragged, 7), NO_WALK);
  assert.deepStrictEqual(foldTask({ ...dragged, tickets: [] }, own.nodes, 7), NO_WALK);
});

test('Reset Layout lays an unfolded task anew and leaves it unfolded, also what was called from its tickets', () => {
  const build = (base: typeof own) => call(unfold(call(NO_WALK, 'T0051', 7, 'T0090', 'left', base), 7, seven, base), 'T0070', 9, 'T0053', 'left', base);
  const walk = { ...build(applyCardOffsets(own, new Map([['T0090', { dx: -700, dy: -300 }]]))), offsets: new Map([['T0053', { dx: 50, dy: 0 }]]) };
  assert.ok(hasShift(walk));
  const reset = placeAnew(walk, { own, links: OWN_LINKS });
  assert.ok(!hasShift(reset));
  assert.deepStrictEqual(reset, build(own));
});

test('a new ticket of an unfolded task takes its place in the tree: most of the tree and what the owner has dragged stay', () => {
  const grown = taskTree([...SEVEN, 'T0054'], [...SEVEN_LINKS, link('T0050', 'T0054')]);
  const walk = unfold(call(NO_WALK, 'T0051', 7, 'T0090', 'left'));
  const place = (from: Walk, id: string) => [nodeOf(draw(from).nodes, id).x, nodeOf(draw(from).nodes, id).y].map(Math.round);
  assert.equal(shiftsFrom(grown, draw(growTree(walk, own.nodes, 7, grown)).nodes).size, 1);
  // The new ticket makes the row wider: the row stays, and only the parent with the folder go to its new middle.
  for (const id of ['T0051', 'T0052']) assert.deepStrictEqual(place(growTree(walk, own.nodes, 7, grown), id), place(walk, id));

  const one = { ...walk, offsets: new Map([['T0052', { dx: -300, dy: 40 }]]) };
  assert.deepStrictEqual(place(growTree(one, own.nodes, 7, grown), 'T0052'), place(one, 'T0052'));

  // The whole tree has been dragged by its folder: all of it stays, and the new ticket stands by its parent, clear of the rest.
  const all = { ...walk, offsets: dragBy(draw(walk).nodes, walk.offsets, 'folder:7', -2000, 500) };
  const after = growTree(all, own.nodes, 7, grown);
  for (const id of ['folder:7', ...SEVEN]) assert.deepStrictEqual(place(after, id), place(all, id));
  const { nodes } = draw(after);
  assertApart(nodes);
  const [parent, added] = ['T0050', 'T0054'].map((id) => nodeOf(nodes, id));
  assert.ok(added.y > parent.y && Math.abs(added.x - parent.x) < 600);
});

test('an unfolded tree the own tree has grown onto moves away as a whole, a card it has grown onto itself steps aside', () => {
  const walk = unfold(call(NO_WALK, 'T0051', 7, 'T0104', 'right'));
  assert.equal(stepAside(walk, { own, links: OWN_LINKS }), walk);
  const hit = nodeOf(draw(walk).nodes, 'T0052');
  const grown = [...own.nodes, { ...hit, id: 'T0105', x: hit.x - 30 }];
  const aside = draw(stepAside(walk, { own: { ...own, nodes: grown }, links: OWN_LINKS })).nodes;
  assert.equal(shiftsFrom(seven, aside).size, 1);
  assertApart([...grown, ...aside.filter((n) => !OWN.includes(n.id))]);

  const beside = call(walk, 'T0060', 8, 'T0052', 'right');
  const wide = taskTree([...SEVEN, 'T0054'], [...SEVEN_LINKS, link('T0050', 'T0054')]);
  const after = draw(stepAside(growTree(beside, own.nodes, 7, wide), { own, links: OWN_LINKS })).nodes;
  assert.equal(shiftsFrom(wide, after).size, 1);
  assertApart(after);
});

test('from the middle of an unfolded row a called ticket goes to the edge of that tree at the same height', () => {
  const walk = unfold(call(NO_WALK, 'T0061', 8, 'T0104', 'right'), 8, eight);
  const { nodes } = draw(call(walk, 'T0070', 9, 'T0061', 'right'));
  const [caller, called] = ['T0061', 'T0070'].map((id) => nodeOf(nodes, id));
  assert.equal(Math.round(called.y), Math.round(caller.y));
  assert.ok(called.x > Math.max(...EIGHT.map((id) => nodeOf(nodes, id).x + caller.width)));
});

test('links inside an unfolded task are drawn once and stay, a link to it from outside that repeats a path is hidden', () => {
  const walk = unfold(call(NO_WALK, 'T0051', 7, 'T0090', 'left'));
  const { edges } = draw(walk, [...SEVEN_LINKS, link('T0050', 'T0090'), link('T0053', 'T0090')]);
  const ids = edges.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(SEVEN_LINKS.every((l) => ids.includes(`${l.from}->${l.to}:tree`)));
  assert.ok(ids.includes('T0053->T0090:tree') && !ids.includes('T0050->T0090:tree'));
});

test('Shift on the folder of an unfolded task takes its whole tree, on a ticket its branch', () => {
  const walk = unfold(call(NO_WALK, 'T0051', 7, 'T0090', 'left'));
  const { nodes } = draw(walk);
  const taken = (id: string) => [...dragBy(nodes, walk.offsets, id, 30, 10).keys()].sort();
  assert.deepStrictEqual(taken('folder:7'), [...SEVEN, 'folder:7']);
  assert.deepStrictEqual(taken('T0051'), ['T0051', 'T0053']);
});

/** T0050 is called from the own tree, T0060 from T0050 and T0070 from T0060; `extra` are more links between them. */
function chain(...extra: TicketLink[]) {
  const links = [...OWN_LINKS, link('T0050', 'T0102'), link('T0060', 'T0050'), link('T0070', 'T0060'), ...extra];
  const calls: [string, number, string][] = [['T0050', 7, 'T0102'], ['T0060', 8, 'T0050'], ['T0070', 9, 'T0060']];
  const walk = calls.reduce((cur, [id, taskId, callerId]) => callTicket(cur, { own, links }, { id, taskId, callerId, side: 'left' }), NO_WALK);
  return { links, walk };
}

const standing = ({ tickets, folders }: Walk) => [tickets.map((ticket) => ticket.id), [...folders.keys()]];

for (const [closed, left, tasks] of [
  ['T0050', [], []],
  ['T0060', ['T0050'], [7]],
  ['T0070', ['T0050', 'T0060'], [7, 8]],
] as const) {
  test(`with ${closed} of a chain closed, what only it tied to the tree leaves with it and the rest stays in place`, () => {
    const { links, walk } = chain();
    const after = closeStrays(closeTicket(walk, closed), OWN, links);
    assert.deepStrictEqual(standing(after), [left, tasks]);
    assert.deepStrictEqual(after.tickets, walk.tickets.filter((ticket) => (left as readonly string[]).includes(ticket.id)));
  });
}

test('a card with another way to the tree stays, and one the owner has dragged leaves like any other', () => {
  const tied = chain(link('T0070', 'T0104'));
  assert.deepStrictEqual(standing(closeStrays(closeTask(tied.walk, 7), OWN, tied.links)), [['T0060', 'T0070'], [8, 9]]);

  const loose = chain();
  const dragged = { ...loose.walk, offsets: new Map([['T0060', { dx: -40, dy: 0 }]]) };
  const after = closeStrays(closeTicket(dragged, 'T0050'), OWN, loose.links);
  assert.deepStrictEqual([standing(after), [...after.offsets]], [[[], []], []]);
});

test('the lines of a folder tie the tickets of its task, and an unfolded task counts with all of its own', () => {
  // T0051 has no way to the tree but the folder of task 7, which it shares with T0050; T0060 hangs on T0051.
  const links = [...OWN_LINKS, link('T0050', 'T0102'), link('T0060', 'T0051')];
  const calls: [string, number, string][] = [['T0050', 7, 'T0102'], ['T0051', 7, 'T0103'], ['T0060', 8, 'T0051']];
  const two = calls.reduce((cur, [id, taskId, callerId]) => callTicket(cur, { own, links }, { id, taskId, callerId, side: 'left' }), NO_WALK);
  assert.deepStrictEqual(standing(closeStrays(two, OWN, links)), [['T0050', 'T0051', 'T0060'], [7, 8]]);
  assert.deepStrictEqual(standing(closeStrays(closeTicket(two, 'T0050'), OWN, links)), [[], []]);

  // T0052 is in the unfolded task 8 and nowhere called: its link to the tree holds the task and what hangs on it.
  const { links: chained, walk } = chain();
  const unfolded = unfoldTask(walk, own.nodes, 8, taskTree(['T0060', 'T0052'], []));
  const held = closeStrays(closeTicket(unfolded, 'T0050'), OWN, [...chained, link('T0052', 'T0103')]);
  assert.deepStrictEqual([standing(held), [...held.trees.keys()]], [[['T0060', 'T0070'], [8, 9]], [8]]);
  const gone = closeStrays(closeTicket(unfolded, 'T0050'), OWN, chained);
  assert.deepStrictEqual([standing(gone), gone.trees.size], [[[], []], 0]);
});

test('a folded task takes along the cards called from what only its tree showed, the rest stays in place', () => {
  // T0070 and T0080 are called from T0061, which no chip has called; T0080 has its own way to the tree as well.
  const links = [...OWN_LINKS, link('T0060', 'T0102'), link('T0070', 'T0061'), link('T0080', 'T0061'), link('T0080', 'T0104')];
  const start = callTicket(NO_WALK, { own, links }, { id: 'T0060', taskId: 8, callerId: 'T0102', side: 'left' });
  const unfolded = unfoldTask(start, own.nodes, 8, taskTree(['T0060', 'T0061'], []));
  const called = (['T0070', 'T0080'] as const).reduce((cur, id, i) => callTicket(cur, { own, links }, { id, taskId: 9 + i, callerId: 'T0061', side: 'left' }), unfolded);
  const folded = foldTask(called, own.nodes, 8);
  const after = withoutStrays(called, folded, OWN, links);
  assert.deepStrictEqual(standing(after), [['T0060', 'T0080'], [8, 10]]);
  assert.deepStrictEqual(after.tickets, folded.tickets.filter((ticket) => ticket.id !== 'T0070'));
  assert.strictEqual(withoutStrays(start, unfolded, OWN, links), unfolded);
});
