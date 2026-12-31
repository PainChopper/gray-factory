import assert from 'node:assert/strict';
import test from 'node:test';
import type { TicketLink } from '../model';
import { pathPoints } from './linePath.ts';
import { applyCardOffsets, branchIds, dragCards, type CardOffsets } from './cardDrags.ts';
import { moveLayout, type LayoutPositionedNode } from './picture.ts';
import { layoutTicketGraph } from './ticketLayout.ts';
import { hiddenLinks } from './ticketLinks.ts';
import { NO_DRAGS, regrowTree } from './regrow.ts';
import {
  addWalk,
  callTicket,
  closeStrays,
  closeTask,
  closeTicket,
  enterTask,
  hasShift,
  isLit,
  NO_WALK,
  placeAnew,
  pressChip,
  stepAside,
  withoutStrays,
  walkLinks,
  type Ground,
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
function call(walk: Walk, id: string, taskId: number, callerId: string, tree = own): Walk {
  return callTicket(walk, { own: tree, links: OWN_LINKS }, { id, taskId, callerId });
}

/** A ticket to call with its link: `in` runs from it to the caller, `out` from the caller to it. */
type Step = readonly [id: string, taskId: number, callerId: string, way: 'in' | 'out'];

const linkOf = ([id, , callerId, way]: Step) => (way === 'in' ? link(id, callerId) : link(callerId, id));

/** Calls the tickets one by one with all their links there. */
function callAll(steps: readonly Step[], extra: TicketLink[] = [], offsets: CardOffsets = NO_WALK.offsets) {
  const links = [...steps.map(linkOf), ...extra];
  const walk = steps.reduce((cur, [id, taskId, callerId]) => callTicket(cur, { own, links: [...OWN_LINKS, ...links] }, { id, taskId, callerId }), { ...NO_WALK, offsets });
  return { links, walk, picture: draw(walk, links) };
}

function draw(walk: Walk, links: TicketLink[] = [], tree = own) {
  return addWalk(tree, walk, walkLinks(OWN, walk.tickets, [...OWN_LINKS, ...links]));
}

function nodeOf(nodes: readonly LayoutPositionedNode[], id: string): LayoutPositionedNode {
  return nodes.find((n) => n.id === id)!;
}

/** How far apart two cards stand, sideways and up and down together. */
function gapOf(a: LayoutPositionedNode, b: LayoutPositionedNode): number {
  return Math.max(a.x - b.x - b.width, b.x - a.x - a.width, 0) + Math.max(a.y - b.y - b.height, b.y - a.y - a.height, 0);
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

test('a called ticket stands close to its caller with the folder right above, whichever of the two relies on the other', () => {
  for (const callerId of ['T0090', 'T0101', 'T0104']) {
    const [relied, relying] = ([['T0050', 7, callerId, 'in'], ['T0200', 7, callerId, 'out']] as const).map((step) => {
      const { nodes } = callAll([step]).picture;
      const [caller, card, folder] = [callerId, step[0], 'folder:7'].map((id) => nodeOf(nodes, id));
      const gap = Math.max(card.x - caller.x - caller.width, caller.x - card.x - card.width);
      assert.ok(gap > 0 && gap < 72 && card.y === caller.y, `${step[0]} at ${callerId}`);
      assert.equal(folder.x, card.x);
      assert.ok(folder.y + folder.height < card.y);
      assertApart(nodes);
      return [card.x, card.y];
    });
    assert.deepStrictEqual(relied, relying);
  }
});

test('the tickets called from the middle of a wide row take the room under the tree and on both sides of the caller', () => {
  const { nodes, left, top, width, height } = callAll([['T0050', 7, 'T0102', 'in'], ['T0060', 8, 'T0102', 'in'], ['T0070', 9, 'T0102', 'in']]).picture;
  const [caller, ...called] = ['T0102', 'T0050', 'T0060', 'T0070'].map((id) => nodeOf(nodes, id));
  assert.ok(called.filter((n) => n.y > caller.y + caller.height).length >= 2, 'under the tree');
  assert.ok(called.some((n) => n.x < caller.x) && called.some((n) => n.x > caller.x), 'on both sides');
  for (const n of nodes) assert.ok(left < n.x && top < n.y && n.x + n.width < left + width && n.y + n.height < top + height, `the canvas takes in ${n.id}`);
  assertApart(nodes);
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
  const chains: Step[][] = [
    [['T0050', 7, 'T0102', 'in']],
    [['T0200', 8, 'T0103', 'out']],
    [['T0050', 7, 'T0102', 'in'], ['T0060', 8, 'T0050', 'out']],
    [['T0050', 7, 'T0104', 'in'], ['T0060', 8, 'T0104', 'out'], ['T0070', 9, 'T0060', 'in']],
    [['T0050', 7, 'T0090', 'in'], ['T0051', 7, 'T0102', 'in'], ['T0060', 8, 'T0051', 'out'], ['T0070', 9, 'T0060', 'in']],
  ];
  for (const chain of chains) {
    const { picture } = callAll(chain);
    assert.deepStrictEqual(hiddenLines(picture), [], chain.map(([id]) => id).join(' '));
    assert.deepStrictEqual(picture.nodes.slice(0, OWN.length), own.nodes);
    assertApart(picture.nodes);
  }
});

test('an arrow that turns leaves a card at its bottom and comes in at its top, as all links of a tree do', () => {
  // The second case: the room above its caller is left to an earlier ticket, so the arrow has to turn.
  const cases: Step[][] = [[['T0050', 7, 'T0102', 'in']], [['T0050', 7, 'T0101', 'in'], ['T0200', 7, 'T0103', 'out']]];
  for (const steps of cases) {
    const { nodes, edges } = callAll(steps).picture;
    const [, , callerId, way] = steps.at(-1)!;
    const { from, to } = linkOf(steps.at(-1)!);
    const line = pathPoints(edges.find((e) => e.from === from && e.to === to)!.path);
    const card = nodeOf(nodes, callerId);
    const [x, y] = way === 'in' ? line.slice(-2) : line;
    assert.deepStrictEqual([x, y], [card.x + card.width / 2, way === 'in' ? card.y : card.y + card.height]);
  }
});

test('the second ticket of a task joins its folder: right under the first one, and never above it', () => {
  const { nodes } = callAll([['T0050', 7, 'T0101', 'in'], ['T0051', 7, 'T0101', 'in'], ['T0060', 8, 'T0101', 'in']]).picture;
  const [first, second] = ['T0050', 'T0051'].map((id) => nodeOf(nodes, id));
  assert.equal(nodes.filter((n) => n.id.startsWith('folder:')).length, 2);
  assert.equal(second.x, first.x);
  assert.ok(second.y > first.y + first.height && second.y < first.y + 2 * first.height);
  assertApart(nodes);

  // Its caller stands above the first ticket.
  const higher = callAll([['T0050', 7, 'T0101', 'in'], ['T0051', 7, 'T0090', 'in']]).picture.nodes;
  assert.ok(nodeOf(higher, 'T0051').y >= nodeOf(higher, 'T0050').y);
});

/** A chain of tickets, one right under another, with `leaves` under its last one: much higher than it is wide. */
function tallTree(leaves: string[] = []) {
  const chain = ['T0090', 'T0101', 'T0102', 'T0103', 'T0104', 'T0105', 'T0106', 'T0107'];
  const ids = [...chain, ...leaves];
  const links = [...chain.slice(1).map((id, i) => link(chain[i], id)), ...leaves.map((id) => link('T0107', id))];
  return { ids, links, own: layoutTicketGraph(ids.map((id) => ({ id })), links) };
}

test('a place for a called ticket is looked for far along a tall tree', () => {
  const tree = tallTree();
  const links = [...tree.links, link('T0050', 'T0090'), link('T0050', 'T0101'), link('T0050', 'T0107')];
  const walk = callTicket(NO_WALK, { own: tree.own, links }, { id: 'T0050', taskId: 7, callerId: 'T0107' });
  // Two of its three links are at the top, and there it stands, though the chip is at the bottom.
  const rise = nodeOf(tree.own.nodes, 'T0107').y - walk.tickets[0].y;
  assert.ok(rise > 900, `${rise} px above its caller`);
});

test('a second ticket of a task stands next to the first one, not where its own arrows are shorter', () => {
  // The first ticket is called from the top of a tall tree, the second one is linked to two cards at its bottom.
  const leaves = ['T0120', 'T0121'];
  const tree = tallTree(leaves);
  const links = [...tree.links, link('T0050', 'T0090'), ...leaves.map((id) => link('T0051', id))];
  const ground: Ground = { own: tree.own, links };
  const first = callTicket(NO_WALK, ground, { id: 'T0050', taskId: 7, callerId: 'T0090' });
  const walk = callTicket(first, ground, { id: 'T0051', taskId: 7, callerId: 'T0120' });
  const { nodes } = addWalk(tree.own, walk, walkLinks(tree.ids, walk.tickets, links));
  const [a, b] = ['T0050', 'T0051'].map((id) => nodeOf(nodes, id));
  assert.ok(gapOf(a, b) <= 100, `${gapOf(a, b)} px apart`);
  assertApart(nodes);
});

test('a third ticket of a task stands next to the second one, which is far from the folder of the task', () => {
  const leaves = ['T0120', 'T0121'];
  const tree = tallTree(leaves);
  const links = [...tree.links, link('T0050', 'T0090'), link('T0051', 'T0090'), ...leaves.map((id) => link('T0052', id))];
  const ground: Ground = { own: tree.own, links };
  const two = ['T0050', 'T0051'].reduce((cur, id) => callTicket(cur, ground, { id, taskId: 7, callerId: 'T0090' }), NO_WALK);
  // The owner has dragged the second ticket down, to where the arrows of the third one go.
  const dragged = { ...two, offsets: new Map([['T0051', { dx: -300, dy: 900 }]]) };
  const walk = callTicket(dragged, ground, { id: 'T0052', taskId: 7, callerId: 'T0120' });
  const { nodes } = addWalk(tree.own, walk, walkLinks(tree.ids, walk.tickets, links));
  const gap = gapOf(nodeOf(nodes, 'T0052'), nodeOf(nodes, 'T0051'));
  assert.ok(gap <= 100, `${gap} px apart`);
  assertApart(nodes);
});

test('a ticket linked to the bottom and to the top of a tall tree stands at the card whose chip has called it', () => {
  const tree = tallTree();
  const links = [...tree.links, link('T0090', 'T0050'), link('T0107', 'T0050')];
  const walk = callTicket(NO_WALK, { own: tree.own, links }, { id: 'T0050', taskId: 7, callerId: 'T0107' });
  const { nodes } = addWalk(tree.own, walk, walkLinks(tree.ids, walk.tickets, links));
  const gap = gapOf(nodeOf(nodes, 'T0050'), nodeOf(nodes, 'T0107'));
  assert.ok(gap <= 100, `${gap} px from its caller`);
  assertApart(nodes);
});

test('a second ticket does not go close under a folder or a ticket of another task', () => {
  const steps: Step[] = [['T0050', 7, 'T0090', 'in'], ['T0060', 8, 'T0101', 'in'], ['T0051', 7, 'T0101', 'in']];
  // The other task as called, and dragged to where the best place for the second ticket is right under it.
  const aside = { dx: -125, dy: 0 };
  for (const offsets of [new Map(), new Map([['folder:8', aside], ['T0060', aside]])]) {
    const { nodes } = callAll(steps, [], offsets).picture;
    const second = nodeOf(nodes, 'T0051');
    for (const n of ['folder:8', 'T0060'].map((id) => nodeOf(nodes, id))) {
      const over = n.x < second.x + second.width && n.x + n.width > second.x && n.y < second.y;
      assert.ok(!over || second.y - n.y - n.height >= 200, `right under ${n.id}`);
    }
    assertApart(nodes);
  }
});

test('a call avoids the cards where the owner has put them', () => {
  const place = nodeOf(draw(call(NO_WALK, 'T0050', 7, 'T0090')).nodes, 'T0050');
  const from = nodeOf(own.nodes, 'T0104');
  const dragged = applyCardOffsets(own, new Map([['T0104', { dx: place.x - from.x, dy: place.y - from.y }]]));
  const { nodes } = draw(call(NO_WALK, 'T0050', 7, 'T0090', dragged), [], dragged);
  assertApart(nodes);

  const first = call(NO_WALK, 'T0060', 8, 'T0101');
  const offsets = new Map([['T0060', { dx: place.x - first.tickets[0].x, dy: place.y - first.tickets[0].y }]]);
  assertApart(draw(call({ ...first, offsets }, 'T0050', 7, 'T0090')).nodes);
});

test('a folder leaves with its last ticket or by its button, the drags are forgotten and the rest stays', () => {
  const both = call(call(call(NO_WALK, 'T0050', 7, 'T0090'), 'T0051', 7, 'T0090'), 'T0060', 8, 'T0090');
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
  const calls = (tree: typeof own) => call(call(NO_WALK, 'T0050', 7, 'T0090', tree), 'T0060', 8, 'T0050', tree);
  const dragged = applyCardOffsets(own, new Map([['T0090', { dx: -900, dy: -300 }]]));
  const walk = { ...calls(dragged), offsets: new Map([['T0060', { dx: 5, dy: 0 }]]) };
  assert.ok(hasShift(walk));
  const lit = new Set(['T0090>T0050']);
  const reset = placeAnew({ ...walk, lit }, { own, links: OWN_LINKS });
  assert.ok(!hasShift(reset));
  assert.deepStrictEqual(reset, { ...calls(own), lit });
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
  const calls: [Step, [string, string][]][] = [
    // The row grows onto the called card.
    [['T0050', 7, 'T0101', 'in'], [['T0105', 'T0090'], ['T0106', 'T0101'], ['T0107', 'T0101']]],
    // The row grows onto the arrow alone.
    [['T0200', 7, 'T0104', 'out'], [['T0105', 'T0090'], ['T0106', 'T0101'], ['T0107', 'T0102']]],
  ];
  for (const [step, added] of calls) {
    const arrow = linkOf(step);
    const [id, taskId, callerId] = step;
    const one = { id, taskId, callerId };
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
  const walk = call(NO_WALK, 'T0050', 7, 'T0104');
  const folder = nodeOf(draw(walk).nodes, 'folder:7');
  const corner = { ...folder, id: 'T0105', x: folder.x - folder.width + 20, y: folder.y - 60 };
  const ground = { own: { ...own, nodes: [...own.nodes, corner] }, links: OWN_LINKS };
  const { nodes } = addWalk(ground.own, stepAside(walk, ground), walkLinks(OWN, walk.tickets, OWN_LINKS));
  assertApart(nodes);
  assert.equal(nodeOf(nodes, 'T0050').y - nodeOf(nodes, 'folder:7').y, nodeOf(draw(walk).nodes, 'T0050').y - folder.y);

  // T0403 has an arrow hidden wherever it stands.
  const ids = ['T0401', 'T0402', 'T0404', 'T0405', 'T0406', 'T0407'];
  const pairs = [['T0401', 'T0403'], ['T0402', 'T0403'], ['T0402', 'T0406'], ['T0402', 'T0407'], ['T0403', 'T0404'], ['T0403', 'T0407'], ['T0404', 'T0406']];
  const links = pairs.map(([from, to]) => link(from, to));
  const treeOf = (count: number) => layoutTicketGraph(ids.slice(0, count).map((id) => ({ id })), links);
  const before = { layout: treeOf(3), drags: NO_DRAGS };
  const called = callTicket(NO_WALK, { own: before.layout, links }, { id: 'T0403', taskId: 7, callerId: 'T0401' });
  const tree = regrowTree(before, treeOf(ids.length), [], () => false).layout;
  assert.ok(hiddenLines(addWalk(tree, called, walkLinks(ids, called.tickets, links))).length > 0);
  assert.equal(stepAside(called, { own: tree, links }), called);
});

test('a folder the tree has grown onto goes alone when the owner has dragged its ticket', () => {
  const walk = { ...callAll([['T0050', 7, 'T0104', 'in']]).walk, offsets: new Map([['T0050', { dx: 300, dy: 0 }]]) };
  const over = { ...nodeOf(draw(walk).nodes, 'folder:7'), id: 'T0105' };
  const ground = { own: { ...own, nodes: [...own.nodes, over] }, links: OWN_LINKS };
  const { nodes } = addWalk(ground.own, stepAside(walk, ground), walkLinks(OWN, walk.tickets, OWN_LINKS));
  assert.deepStrictEqual(nodeOf(nodes, 'T0050'), nodeOf(draw(walk).nodes, 'T0050'));
  assertApart(nodes);
});

test('what the owner has laid over a called card does not drive it away, and a dragged folder has its other tickets called to it', () => {
  const ground = grownBy([['T0105', 'T0090'], ['T0106', 'T0101'], ['T0107', 'T0101']]);
  const walk = call(call(NO_WALK, 'T0050', 7, 'T0101'), 'T0051', 7, 'T0101');
  assert.equal(stepAside(walk, ground, [...ground.own.nodes, ...draw(walk).nodes.slice(OWN.length)]), walk);
  const dragged = { ...walk, offsets: new Map([['folder:7', { dx: -900, dy: 0 }]]) };
  const { nodes } = addWalk(ground.own, stepAside(dragged, ground), walkLinks(OWN, dragged.tickets, ground.links));
  assert.deepStrictEqual(nodeOf(nodes, 'folder:7'), nodeOf(draw(dragged).nodes, 'folder:7'));
  assert.equal(nodeOf(nodes, 'T0050').x, nodeOf(nodes, 'folder:7').x);
  assertApart(nodes);
});

test('a new link that repeats a path is not drawn, and the links of the tree stay whatever the called tickets add', () => {
  const walk = call(call(NO_WALK, 'T0050', 7, 'T0090'), 'T0051', 7, 'T0090');
  // T0050 -> T0090 repeats the path through T0051; T0090 -> T0101 has now a way through T0095 as well.
  const between = call(walk, 'T0095', 8, 'T0101');
  const result = draw(between, [link('T0050', 'T0051'), link('T0051', 'T0090'), link('T0050', 'T0090'), link('T0090', 'T0095'), link('T0095', 'T0101')]);
  const added = result.edges.filter((e) => e.kind === 'tree' && !own.edges.some((o) => o.id === e.id)).map((e) => e.id);
  assert.deepStrictEqual(added.sort(), ['T0050->T0051:tree', 'T0051->T0090:tree', 'T0090->T0095:tree', 'T0095->T0101:tree']);
  assert.deepStrictEqual(result.edges.filter((e) => own.edges.some((o) => o.id === e.id)), own.edges);
});

test('a link at the same height goes from side to side, and the folder is tied to the tickets without a parent of their task', () => {
  const steps: Step[] = [['T0050', 7, 'T0090', 'in'], ['T0051', 7, 'T0102', 'in']];
  const { nodes, edges } = callAll(steps, [link('T0050', 'T0051')]).picture;
  const [card, caller] = ['T0050', 'T0090'].map((id) => nodeOf(nodes, id));
  const { start, pieces } = edges.find((e) => e.id === 'T0050->T0090:tree')!.path;
  const end = pieces.at(-1)!.to;
  assert.deepStrictEqual([start.x, end.x, start.y], [card.x + card.width, caller.x, end.y]);
  assert.deepStrictEqual(edges.filter((e) => e.kind === 'folder').map((e) => e.to), ['T0050']);
  const free = callAll(steps).picture;
  assert.deepStrictEqual(free.edges.filter((e) => e.kind === 'folder').map((e) => e.to), ['T0050', 'T0051']);
});

test('a drag of a folder moves it alone, with Shift together with its tickets', () => {
  const walk = call(call(NO_WALK, 'T0050', 7, 'T0090'), 'T0051', 7, 'T0090');
  const { nodes } = draw(walk, [link('T0050', 'T0051'), link('T0051', 'T0090')]);
  assert.deepStrictEqual([...dragBy(nodes, walk.offsets, 'folder:7', 30, 10, false).keys()], ['folder:7']);
  assert.deepStrictEqual([...dragBy(nodes, walk.offsets, 'folder:7', 30, 10).keys()], ['folder:7', 'T0050', 'T0051']);
});

/** T0050 is called from the own tree, T0060 from T0050 and T0070 from T0060; `extra` are more links between them. */
function chain(...extra: TicketLink[]) {
  const links = [...OWN_LINKS, link('T0050', 'T0102'), link('T0060', 'T0050'), link('T0070', 'T0060'), ...extra];
  const calls: [string, number, string][] = [['T0050', 7, 'T0102'], ['T0060', 8, 'T0050'], ['T0070', 9, 'T0060']];
  const walk = calls.reduce((cur, [id, taskId, callerId]) => pressChip(cur, { own, links }, { id, taskId, callerId }), NO_WALK);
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
  const two = calls.reduce((cur, [id, taskId, callerId]) => callTicket(cur, { own, links }, { id, taskId, callerId }), NO_WALK);
  assert.deepStrictEqual(standing(closeStrays(two, OWN, links)), [['T0050', 'T0051', 'T0060'], [7, 8]]);
  assert.deepStrictEqual(standing(closeStrays(closeTicket(two, 'T0050'), OWN, links)), [[], []]);
});

test('only a close takes the strays along', () => {
  const { links, walk } = chain();
  const closed = closeTicket(walk, 'T0050');
  assert.deepStrictEqual(standing(withoutStrays(walk, closed, OWN, links)), [[], []]);
  assert.strictEqual(withoutStrays(closed, walk, OWN, links), walk);
});

/** The tree is task 1; T0050 of task 7 is called from T0104, and T0060 of task 8 from T0050. */
const TASKS: Record<number, string[]> = { 1: OWN, 7: ['T0050', 'T0051'], 8: ['T0060', 'T0061'] };
const taskOf = (id: string) => Number(Object.keys(TASKS).find((taskId) => TASKS[Number(taskId)].includes(id)));
const CROSS = [...OWN_LINKS, link('T0050', 'T0104'), link('T0060', 'T0050'), link('T0051', 'T0050'), link('T0061', 'T0060')];

function walked(...calls: [string, string][]): Walk {
  return calls.reduce((cur, [id, callerId]) => callTicket(cur, { own, links: CROSS }, { id, taskId: taskOf(id), callerId }), NO_WALK);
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

test('the folder of a linked task is entered: of the former task the linked ticket stays, in its place when the trees are apart, and the rest leaves', () => {
  const walk = walked(['T0050', 'T0104']);
  const before = places(canvas(1, own, walk).nodes);
  const next = enter(1, own, walk, 7);
  assert.deepStrictEqual(standing(next.walk), [['T0104'], [1]]);
  const after = places(canvas(7, next.layout, next.walk).nodes);
  for (const id of ['T0104', 'T0050']) assert.deepStrictEqual(after[id], before[id]);
  assertApart(canvas(7, next.layout, next.walk).nodes);
});

test('a chain through a third task: the ticket it hangs on stays, and with the trees apart nothing moves and the way back gives the same picture', () => {
  const dragged = { ...walked(['T0050', 'T0104'], ['T0060', 'T0050']), offsets: new Map([['T0050', { dx: 0, dy: 90 }]]) };
  const picture = canvas(1, own, dragged);
  const there = enter(1, own, dragged, 8);
  assert.deepStrictEqual(standing(there.walk), [['T0050', 'T0104'], [7, 1]]);
  const after = canvas(8, there.layout, there.walk).nodes;
  for (const id of ['folder:7', 'T0050', 'T0104']) assert.deepStrictEqual(places(after)[id], places(picture.nodes)[id]);
  assertApart(after);

  const back = enter(8, there.layout, there.walk, 1);
  assert.deepStrictEqual(places(canvas(1, back.layout, back.walk).nodes), places(picture.nodes));
});

test('a close after the switch takes the cards left without a line to the new tree', () => {
  const next = enter(1, own, walked(['T0050', 'T0104'], ['T0060', 'T0050']), 8);
  const after = closeStrays(closeTicket(next.walk, 'T0050'), TASKS[8], CROSS);
  assert.deepStrictEqual(standing(after), [[], []]);
});

test('a former task whose link a poll has taken away leaves without an empty folder', () => {
  const links = CROSS.filter(({ to }) => to !== 'T0104');
  const next = enter(1, own, walked(['T0050', 'T0104'], ['T0060', 'T0050']), 8, links);
  assert.deepStrictEqual(standing(next.walk), [['T0050'], [7]]);
});

test('Reset Layout after the switch keeps everything that is called', () => {
  const next = enter(1, own, walked(['T0050', 'T0104'], ['T0060', 'T0050']), 8);
  const anew = placeAnew(next.walk, { own: next.layout, links: CROSS });
  assert.deepStrictEqual(standing(anew), standing(next.walk));
  assertApart(canvas(8, next.layout, anew).nodes);
});

/** Presses, one after another, the chips `callerId>id` of the tickets of `chain`. */
function press({ walk, links }: ReturnType<typeof chain>, ...chips: string[]): Walk {
  return chips.reduce((cur, chip) => {
    const [callerId, id] = chip.split('>');
    const taskId = { T0050: 7, T0060: 8, T0070: 9 }[id] ?? 0;
    return withoutStrays(cur, pressChip(cur, { own, links }, { id, taskId, callerId }), OWN, links);
  }, walk);
}

const isOn = (walk: Walk, chip: string) => {
  const [callerId, id] = chip.split('>');
  return isLit(walk, new Set(OWN), callerId, id);
};

test('only the pressed chip is lit, and another chip to a standing card lights up and moves nothing', () => {
  const given = chain(link('T0050', 'T0070'));
  assert.deepStrictEqual(['T0102>T0050', 'T0070>T0050'].map((chip) => isOn(given.walk, chip)), [true, false]);
  const both = press(given, 'T0070>T0050');
  assert.deepStrictEqual(['T0102>T0050', 'T0070>T0050'].map((chip) => isOn(both, chip)), [true, true]);
  assert.strictEqual(both.tickets, given.walk.tickets);
  assert.strictEqual(both.folders, given.walk.folders);
});

test('a lit chip on a called card goes out alone while another one holds the ticket, and the ticket leaves with the last', () => {
  const given = chain(link('T0050', 'T0070'), link('T0070', 'T0104'));
  // T0050 was called from a card of the tree: that call holds it too.
  assert.deepStrictEqual(press(given, 'T0070>T0050', 'T0070>T0050'), given.walk);
  const one = press(given, 'T0070>T0060', 'T0050>T0060');
  assert.deepStrictEqual([standing(one), isOn(one, 'T0070>T0060')], [standing(given.walk), true]);
  assert.deepStrictEqual(standing(press({ ...given, walk: one }, 'T0070>T0060')), [['T0050', 'T0070'], [7, 9]]);
});

test('a link a poll has taken away no longer holds its card', () => {
  const given = chain(link('T0070', 'T0104'));
  const walk = press(given, 'T0070>T0060');
  const links = given.links.filter(({ from, to }) => from !== 'T0070' || to !== 'T0060');
  assert.deepStrictEqual(standing(press({ links, walk }, 'T0050>T0060')), [['T0050', 'T0070'], [7, 9]]);
});

test('a called ticket left without a lit chip stays, and a chip on a called card lights first and takes it off next', () => {
  // With task 7 closed, T0060 and T0070 stay by links of their own, and no chip to T0060 has been pressed.
  const given = chain(link('T0060', 'T0104'), link('T0070', 'T0103'));
  const walk = withoutStrays(given.walk, closeTask(given.walk, 7), OWN, given.links);
  assert.deepStrictEqual([standing(walk), isOn(walk, 'T0070>T0060')], [[['T0060', 'T0070'], [8, 9]], false]);
  const lit = press({ ...given, walk }, 'T0070>T0060');
  assert.deepStrictEqual([standing(lit), isOn(lit, 'T0070>T0060')], [standing(walk), true]);
  assert.deepStrictEqual(standing(press({ ...given, walk }, 'T0070>T0060', 'T0070>T0060')), [['T0070'], [9]]);
});

test('a chip on a card of the tree is lit while its ticket stands, whoever has called it, and takes it off at once', () => {
  const given = chain(link('T0060', 'T0104'));
  assert.deepStrictEqual([isOn(given.walk, 'T0104>T0060'), isOn(NO_WALK, 'T0104>T0060')], [true, false]);
  assert.deepStrictEqual(standing(press(given, 'T0104>T0060')), [['T0050'], [7]]);
});

test('the last lit chip whose ticket holds its own card takes only that card off, one step back', () => {
  // T0060 names T0050, which holds it. The call from the tree holds T0050.
  assert.deepStrictEqual(standing(press(chain(), 'T0060>T0050', 'T0060>T0050')), standing(chain().walk));
  // With no chip pressed before, the one on T0060 is the last.
  const given = chain();
  const dark = { ...given, walk: { ...given.walk, lit: new Set<string>() } };
  assert.deepStrictEqual(standing(press(dark, 'T0060>T0050', 'T0060>T0050')), [['T0050'], [7]]);
});

test('a chip on a card of the tree takes off its ticket with all that hung on it, however many chips are lit', () => {
  // T0060 and T0070, of two tasks, hang on T0050 alone, and the chips between all three are pressed.
  const given = chain(link('T0050', 'T0070'));
  const walk = press(given, 'T0070>T0050', 'T0070>T0060');
  const none = press({ ...given, walk }, 'T0102>T0050');
  assert.deepStrictEqual([standing(none), [...none.lit]], [[[], []], []]);
});

test('what has a second line to the tree stays when its ticket is taken off from a card of the tree', () => {
  const given = chain(link('T0070', 'T0104'));
  const walk = press(given, 'T0070>T0060', 'T0102>T0050');
  assert.deepStrictEqual([standing(walk), [...walk.lit].sort()], [[['T0060', 'T0070'], [8, 9]], ['T0060>T0070', 'T0070>T0060']]);
});

test('a chip that leads to a ticket of the tree is lit and takes its own card off, with what only that card tied to the tree', () => {
  const given = chain(link('T0060', 'T0104'));
  assert.equal(isOn(given.walk, 'T0060>T0104'), true);
  assert.deepStrictEqual(standing(press(given, 'T0060>T0104')), [['T0050'], [7]]);
});

test('the cross of a folder puts out every chip to its tickets and on them, and they come back dark', () => {
  const given = chain(link('T0050', 'T0070'), link('T0070', 'T0104'));
  const walk = press(given, 'T0070>T0050');
  const closed = closeTask(walk, 7);
  assert.deepStrictEqual([...closed.lit], ['T0060>T0070']);
  assert.equal(isOn(press({ ...given, walk: closed }, 'T0102>T0050'), 'T0070>T0050'), false);
});

test('after the switch only the chips with both cards on the canvas stay lit', () => {
  const links = [...CROSS, link('T0060', 'T0101')];
  const walk = ([['T0104', 'T0050'], ['T0101', 'T0060'], ['T0050', 'T0060']] as const).reduce(
    (cur, [callerId, id]) => pressChip(cur, { own, links }, { id, taskId: taskOf(id), callerId }),
    NO_WALK,
  );
  assert.deepStrictEqual([...enter(1, own, walk, 8, links).walk.lit].sort(), ['T0050>T0060', 'T0101>T0060', 'T0104>T0050']);
  const without = links.filter(({ to }) => to !== 'T0101');
  assert.deepStrictEqual([...enter(1, own, walk, 8, without).walk.lit].sort(), ['T0050>T0060', 'T0104>T0050']);
});

test('after the switch a chip on a card of the new tree is lit for a standing ticket and takes it off', () => {
  const next = enter(1, own, walked(['T0050', 'T0104'], ['T0060', 'T0050']), 7);
  const tree = new Set(TASKS[7]);
  assert.deepStrictEqual([[...next.walk.lit], isLit(next.walk, tree, 'T0050', 'T0060')], [[], true]);
  const off = pressChip(next.walk, { own: next.layout, links: CROSS }, { id: 'T0060', taskId: 8, callerId: 'T0050' });
  assert.deepStrictEqual(standing(off), [['T0104'], [1]]);
});

test('the arrows tell the hidden links of the tree and of the called tickets alike, and never one that is drawn', () => {
  const base = [link('T0102', 'T0120'), link('T0090', 'T0120')];
  const ids = [...OWN, 'T0120'];
  const links = [...OWN_LINKS, ...base, link('T0102', 'T0110'), link('T0110', 'T0120'), link('T0090', 'T0110')];
  const tree = layoutTicketGraph(ids.map((id) => ({ id })), links);
  const walk = callTicket(NO_WALK, { own: tree, links }, { id: 'T0110', taskId: 7, callerId: 'T0102' });
  const picture = addWalk(tree, walk, walkLinks(ids, walk.tickets, links));
  // T0102 -> T0120 is an arrow of the tree, though a path now leads through the called T0110 as well.
  assert.ok(picture.edges.some((e) => e.id === 'T0102->T0120:tree'));
  assert.deepStrictEqual(Object.fromEntries(hiddenLinks(picture, links)), {
    'T0102->T0120:tree': ['T0090'],
    'T0102->T0110:tree': ['T0090'],
    'T0110->T0120:tree': ['T0090'],
  });
});
