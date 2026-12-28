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
  enterTask,
  hasShift,
  NO_WALK,
  placeAnew,
  pressChip,
  stepAside,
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
  return addWalk(tree, walk, walkLinks(OWN, walk.tickets, [...OWN_LINKS, ...links]));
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
    const picture = (cur: Walk) => addWalk(ground.own, cur, walkLinks(ground.own.nodes.map((n) => n.id), cur.tickets, ground.links));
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
  const { nodes } = addWalk(ground.own, stepAside(walk, ground), walkLinks(OWN, walk.tickets, OWN_LINKS));
  assertApart(nodes);
  assert.equal(nodeOf(nodes, 'T0050').y - nodeOf(nodes, 'folder:7').y, nodeOf(draw(walk).nodes, 'T0050').y - folder.y);

  // T0404 has the second of its arrows hidden wherever it stands.
  const ids = ['T0401', 'T0402', 'T0403', 'T0405', 'T0406', 'T0407', 'T0408'];
  const pairs = [['T0401', 'T0402'], ['T0401', 'T0403'], ['T0402', 'T0403'], ['T0402', 'T0404'], ['T0404', 'T0406'], ['T0404', 'T0408'], ['T0406', 'T0408']];
  const links = pairs.map(([from, to]) => link(from, to));
  const treeOf = (count: number) => layoutTicketGraph(ids.slice(0, count).map((id) => ({ id })), links);
  let tree = { layout: treeOf(2), offsets: new Map() as CardOffsets };
  let cur = callTicket(NO_WALK, { own: tree.layout, links }, { id: 'T0404', taskId: 7, callerId: 'T0402', side: 'right' });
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
  const { nodes } = addWalk(ground.own, stepAside(dragged, ground), walkLinks(OWN, dragged.tickets, ground.links));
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

test('the lines of a folder tie the tickets of its task', () => {
  // T0051 has no way to the tree but the folder of task 7, which it shares with T0050; T0060 hangs on T0051.
  const links = [...OWN_LINKS, link('T0050', 'T0102'), link('T0060', 'T0051')];
  const calls: [string, number, string][] = [['T0050', 7, 'T0102'], ['T0051', 7, 'T0103'], ['T0060', 8, 'T0051']];
  const two = calls.reduce((cur, [id, taskId, callerId]) => callTicket(cur, { own, links }, { id, taskId, callerId, side: 'left' }), NO_WALK);
  assert.deepStrictEqual(standing(closeStrays(two, OWN, links)), [['T0050', 'T0051', 'T0060'], [7, 8]]);
  assert.deepStrictEqual(standing(closeStrays(closeTicket(two, 'T0050'), OWN, links)), [[], []]);
});

test('only a close takes the strays along', () => {
  const { links, walk } = chain();
  const closed = closeTicket(walk, 'T0050');
  assert.deepStrictEqual(standing(withoutStrays(walk, closed, OWN, links)), [[], []]);
  assert.strictEqual(withoutStrays(closed, walk, OWN, links), walk);
});

/** The tree is task 1; T0050 of task 7 is called from T0102, and T0060 of task 8 from T0050. */
const TASKS: Record<number, string[]> = { 1: OWN, 7: ['T0050', 'T0051'], 8: ['T0060', 'T0061'] };
const taskOf = (id: string) => Number(Object.keys(TASKS).find((taskId) => TASKS[Number(taskId)].includes(id)));
const CROSS = [...OWN_LINKS, link('T0050', 'T0102'), link('T0060', 'T0050'), link('T0051', 'T0050'), link('T0061', 'T0060')];

function walked(...calls: [string, string][]): Walk {
  return calls.reduce((cur, [id, callerId]) => callTicket(cur, { own, links: CROSS }, { id, taskId: taskOf(id), callerId, side: 'right' }), NO_WALK);
}

/** The folder of `taskId` is double-clicked while `formerId` is the tree. */
function enter(formerId: number, shown: typeof own, walk: Walk, taskId: number, links = CROSS, offsets: CardOffsets = new Map()) {
  const layout = layoutTicketGraph(TASKS[taskId].map((id) => ({ id })), links);
  return enterTask({ taskId: formerId, own: shown, walk }, taskId, { layout, offsets }, links, taskOf);
}

function canvas(taskId: number, layout: typeof own, walk: Walk, links = CROSS) {
  return addWalk(layout, walk, walkLinks(TASKS[taskId], walk.tickets, links));
}

const places = (nodes: readonly LayoutPositionedNode[]) => Object.fromEntries(nodes.map(({ id, x, y }) => [id, [x, y]]));

test('the folder of a linked task is entered: of the former task the linked ticket stays in its place, the rest leaves', () => {
  const walk = walked(['T0050', 'T0102']);
  const before = places(canvas(1, own, walk).nodes);
  const next = enter(1, own, walk, 7);
  assert.deepStrictEqual(standing(next.walk), [['T0102'], [1]]);
  const after = places(canvas(7, next.layout, next.walk).nodes);
  for (const id of ['T0102', 'T0050']) assert.deepStrictEqual(after[id], before[id]);
  assertApart(canvas(7, next.layout, next.walk).nodes);
});

test('a chain through a third task: the ticket it hangs on stays, all that was called stands where it stood, and the way back gives the same picture', () => {
  const dragged = { ...walked(['T0050', 'T0102'], ['T0060', 'T0050']), offsets: new Map([['T0050', { dx: 0, dy: 90 }]]) };
  const picture = canvas(1, own, dragged);
  const there = enter(1, own, dragged, 8);
  assert.deepStrictEqual(standing(there.walk), [['T0050', 'T0102'], [7, 1]]);
  const after = canvas(8, there.layout, there.walk).nodes;
  for (const id of ['folder:7', 'T0050', 'T0102']) assert.deepStrictEqual(places(after)[id], places(picture.nodes)[id]);
  assertApart(after);

  const back = enter(8, there.layout, there.walk, 1);
  assert.deepStrictEqual(places(canvas(1, back.layout, back.walk).nodes), places(picture.nodes));
});

test('a tree with no room round its called card stands aside, and nothing grey moves', () => {
  const wide = ['T0052', 'T0053', 'T0054', 'T0055', 'T0056', 'T0057'];
  const links = [...CROSS, ...wide.map((id) => link('T0050', id))];
  // Dragged close to the tree: the children of T0050 would come onto the grey card.
  const walk = { ...walked(['T0050', 'T0102']), offsets: new Map([['T0050', { dx: -520, dy: 0 }]]) };
  const layout = layoutTicketGraph(['T0050', ...wide].map((id) => ({ id })), links);
  const next = enterTask({ taskId: 1, own, walk }, 7, { layout, offsets: new Map() }, links, (id) => (wide.includes(id) ? 7 : taskOf(id)));
  const { nodes } = addWalk(next.layout, next.walk, walkLinks(['T0050', ...wide], next.walk.tickets, links));
  assert.deepStrictEqual(places(nodes).T0102, places(own.nodes).T0102);
  assert.ok(String(places(nodes).T0050) !== String(places(canvas(1, own, walk).nodes).T0050));
  assertApart(nodes);
});

test('a close after the switch takes the cards left without a line to the new tree', () => {
  const next = enter(1, own, walked(['T0050', 'T0102'], ['T0060', 'T0050']), 8);
  const after = closeStrays(closeTicket(next.walk, 'T0050'), TASKS[8], CROSS);
  assert.deepStrictEqual(standing(after), [[], []]);
});

test('a former task whose link a poll has taken away leaves without an empty folder', () => {
  const links = CROSS.filter(({ to }) => to !== 'T0102');
  const next = enter(1, own, walked(['T0050', 'T0102'], ['T0060', 'T0050']), 8, links);
  assert.deepStrictEqual(standing(next.walk), [['T0050'], [7]]);
});

test('Reset Layout after the switch places everything anew round the new tree', () => {
  const next = enter(1, own, walked(['T0050', 'T0102'], ['T0060', 'T0050']), 8);
  const anew = placeAnew(next.walk, { own: next.layout, links: CROSS });
  assert.deepStrictEqual(standing(anew), standing(next.walk));
  assertApart(canvas(8, next.layout, anew).nodes);
});

/** Presses, in `chain`, the chip of `callerId` that leads to `id`, and gives what is left on the canvas. */
function press({ walk, links }: ReturnType<typeof chain>, callerId: string, id: string) {
  const after = pressChip(walk, { own, links }, { id, taskId: 7, callerId, side: 'right' });
  return standing(withoutStrays(walk, after, OWN, links));
}

test('a lit chip whose ticket holds its own card takes only that card off', () => {
  // T0070 names T0050, two steps back.
  assert.deepStrictEqual(press(chain(link('T0050', 'T0070')), 'T0070', 'T0050'), [['T0050', 'T0060'], [7, 8]]);
});

test('a lit chip takes the named ticket off when its own card has another way to the tree', () => {
  assert.deepStrictEqual(press(chain(link('T0050', 'T0070'), link('T0070', 'T0104')), 'T0070', 'T0050'), [['T0060', 'T0070'], [8, 9]]);
});

test('what hangs only on the card that a lit chip takes off leaves with it', () => {
  assert.deepStrictEqual(press(chain(), 'T0060', 'T0050'), [['T0050'], [7]]);
});

test('a lit chip on a card of the tree takes the named ticket off with all that hung on it', () => {
  assert.deepStrictEqual(press(chain(), 'T0102', 'T0050'), [[], []]);
});

test('a chip that leads to a ticket of the tree takes its own card off, with what only that card tied to the tree', () => {
  assert.deepStrictEqual(press(chain(link('T0060', 'T0104')), 'T0060', 'T0104'), [['T0050'], [7]]);
});
