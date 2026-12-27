import assert from 'node:assert/strict';
import test from 'node:test';
import type { TicketLink } from '../model';
import { applyCardOffsets, layoutTicketGraph, startCardDrag, type LayoutPositionedNode } from './ticketLayout.ts';
import { addWalk, callTicket, closeTask, closeTicket, hasShift, NO_WALK, placeAnew, stepAside, walkLinks, type Side, type Walk } from './walk.ts';

function link(from: string, to: string, extra: Partial<TicketLink> = {}): TicketLink {
  return { from, to, strength: 'strong', direction: 'back', sections: ['RequiredReads'], mutual: false, ...extra };
}

const OWN = ['T0090', 'T0101', 'T0102', 'T0103', 'T0104'];
/** T0090 over a row of four: the cards of the middle have neighbours on both sides. */
const OWN_LINKS = OWN.slice(1).map((id) => link('T0090', id));
const own = layoutTicketGraph(OWN.map((id) => ({ id })), OWN_LINKS);

/** Calls `id` of the task `taskId` from the chip of `callerId`. */
function call(walk: Walk, id: string, taskId: number, callerId: string, side: Side, tree = own): Walk {
  return callTicket(walk, tree.nodes, { id, taskId, callerId, side });
}

function draw(walk: Walk, links: TicketLink[] = [], tree = own) {
  return addWalk(tree, walk, walkLinks(OWN, walk.tickets, [...OWN_LINKS, ...links]));
}

function nodeOf(nodes: readonly LayoutPositionedNode[], id: string): LayoutPositionedNode {
  return nodes.find((n) => n.id === id)!;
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
  const reset = placeAnew(walk, own.nodes);
  assert.ok(!hasShift(reset));
  assert.deepStrictEqual(reset, calls(own));
});

test('a tree that has grown onto a called card moves it aside, but not the one the owner has dragged', () => {
  const walk = call(NO_WALK, 'T0050', 7, 'T0104', 'right');
  assert.equal(stepAside(walk, own.nodes), walk);
  const at = walk.tickets[0];
  const grown = [...own.nodes, { ...nodeOf(own.nodes, 'T0104'), id: 'T0105', x: at.x - 40 }];
  const aside = stepAside(walk, grown);
  assertApart([...grown, ...draw(aside).nodes.filter((n) => !OWN.includes(n.id))]);
  assert.deepStrictEqual(aside.folders, walk.folders);
  const touched = { ...walk, offsets: new Map([['T0050', { dx: 3, dy: 0 }]]) };
  assert.equal(stepAside(touched, grown), touched);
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
  assert.deepStrictEqual([...startCardDrag(nodes, walk.offsets, 'folder:7')(30, 10).keys()], ['folder:7']);
  assert.deepStrictEqual([...startCardDrag(nodes, walk.offsets, 'folder:7', true)(30, 10).keys()], ['folder:7', 'T0050', 'T0051']);
});
