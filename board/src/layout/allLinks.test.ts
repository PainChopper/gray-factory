import assert from 'node:assert/strict';
import test from 'node:test';
import type { TicketLink } from '../model';
import { drawAllLinks, type AddedLinks } from './allLinks.ts';
import { applyCardOffsets } from './cardDrags.ts';
import { movePath, pathPoints, pathText } from './linePath.ts';
import { drawnLine, merge, runsUnder } from './openWay.ts';
import type { TicketLayoutResult } from './picture.ts';
import { TIP } from './straightTips.ts';
import { layoutTicketGraph } from './ticketLayout.ts';
import { hiddenLinks } from './ticketLinks.ts';
import { addWalk, callTicket, NO_WALK, walkLinks } from './walk.ts';

const link = (from: number, to: number): TicketLink => ({ from: idOf(from), to: idOf(to), strength: 'strong', direction: 'back', sections: [], mutual: false });
const idOf = (n: number) => `T000${n}`;

/** A chain of six where every ticket relies on all those before it: ten links have no arrow. */
const CHAIN = [1, 2, 3, 4, 5, 6];
const LINKS = CHAIN.flatMap((to) => CHAIN.filter((from) => from < to).map((from) => link(from, to)));
const chain = layoutTicketGraph(CHAIN.map((n) => ({ id: idOf(n) })), LINKS);

const pathOf = (picture: TicketLayoutResult, id: string) => picture.edges.find((edge) => edge.id === id)!.path;
/** The same text for the same way. */
const lineOf = (picture: TicketLayoutResult, id: string) => pathText(pathOf(picture, id));
const drawAnew = (layout: TicketLayoutResult, links: readonly TicketLink[] = LINKS) => drawAllLinks(layout, links).picture;

/** Draws one picture after another, each from the arrows added to the former one, as the tree does. */
function drawInTurn() {
  let last: AddedLinks | null = null;
  return (layout: TicketLayoutResult, dragging = false): TicketLayoutResult => {
    const { picture, added } = drawAllLinks(layout, LINKS, dragging, last);
    // The tree keeps them while it is rendered: another object for the same picture would make it render without end.
    assert.equal(drawAllLinks(layout, LINKS, dragging, added).added, added);
    last = added;
    return picture;
  };
}

/** Every link has one arrow, what was there is as it was, and the new arrows are in sight and apart from all others. */
function assertAllDrawn(before: TicketLayoutResult, after: TicketLayoutResult, links: readonly TicketLink[]): void {
  assert.deepStrictEqual(after.nodes, before.nodes);
  assert.deepStrictEqual(after.edges.slice(0, before.edges.length), before.edges);
  const pairs = after.edges.filter((edge) => edge.kind !== 'folder').map(({ from, to }) => `${from}->${to}`);
  assert.deepStrictEqual(pairs.sort(), links.map(({ from, to }) => `${from}->${to}`).sort());
  const lines = after.edges.map(({ from, to, path }) => drawnLine(from, to, path));
  lines.forEach((line, i) => {
    if (i < before.edges.length) return;
    const name = `${line.from}->${line.to}`;
    // A rounded corner may cut the corner of the room round a card.
    for (const n of after.nodes) if (n.id !== line.from && n.id !== line.to) assert.ok(!runsUnder(line.points, { ...n, x: n.x + 2, y: n.y + 2, width: n.width - 4, height: n.height - 4 }), `${name} under ${n.id}`);
    for (const other of lines.slice(0, i)) assert.ok(!merge(line, other), `${name} along ${other.from}->${other.to}`);
    assert.ok(line.box[0] >= after.left && line.box[1] >= after.top && line.box[2] <= after.left + after.width && line.box[3] <= after.top + after.height, `${name} on the canvas`);
  });
}

test('every link gets an arrow of its own, clear of the cards and of the other arrows, and none tells about a hidden link', () => {
  assert.ok(hiddenLinks(chain, LINKS).size > 0);
  const all = drawAnew(chain);
  assertAllDrawn(chain, all, LINKS);
  assert.equal(hiddenLinks(all, LINKS).size, 0);
});

test('an added arrow is kept off every straight stretch of a curve, a short one as well', () => {
  const links = [link(1, 2), link(2, 3), link(3, 5), link(4, 5), link(2, 5)];
  const tree = layoutTicketGraph([1, 2, 3, 4, 5].map((n) => ({ id: idOf(n) })), links);
  // The one link with no arrow in the tree. It ends going down a column; by the long stretches of the curves alone that
  // column would be 28 px to the left of this one.
  const column = Number(/ L (\S+) \S+$/.exec(lineOf(drawAnew(tree, links), 'T0002->T0005:tree'))?.[1]);
  assert.ok(Math.abs(column - 383.5) < 14, `the arrow goes down at x = ${column}`);
});

test('the added arrows are looked for anew when an arrow of the tree goes another way between the same cards', () => {
  const { added } = drawAllLinks(chain, LINKS);
  const other = { ...chain, edges: chain.edges.map((e) => ({ ...e, path: movePath(e.path, 7, 0) })) };
  assert.ok(drawAllLinks(other, LINKS, false, added).added !== added);
});

test('an added arrow leaves the edge of one card and comes straight into the other', () => {
  const all = drawAnew(chain);
  for (const { from, to, path } of all.edges.slice(chain.edges.length)) {
    const { points } = drawnLine(from, to, path);
    const onEdge = (id: string, x: number, y: number) => {
      const n = all.nodes.find((node) => node.id === id)!;
      return ((x === n.x || x === n.x + n.width) && y > n.y && y < n.y + n.height) || ((y === n.y || y === n.y + n.height) && x > n.x && x < n.x + n.width);
    };
    assert.ok(onEdge(from, points[0], points[1]), `${from}->${to} begins at its card`);
    const [ax, ay, bx, by] = points.slice(-4);
    assert.ok(onEdge(to, bx, by), `${from}->${to} ends at its card`);
    assert.ok(Math.hypot(bx - ax, by - ay) > TIP - 0.01 && (ax === bx || ay === by), `${from}->${to} comes in straight`);
  }
});

test('the links of a called ticket get their arrows too', () => {
  const links = [...LINKS, link(1, 9), link(2, 9)];
  const walk = callTicket(NO_WALK, { own: chain, links }, { id: idOf(9), taskId: 7, callerId: idOf(1) });
  const picture = addWalk(chain, walk, walkLinks(chain.nodes.map((n) => n.id), walk.tickets, links));
  assert.ok(!picture.edges.some((edge) => edge.id === 'T0001->T0009:tree'));
  assertAllDrawn(picture, drawAnew(picture, links), links);
});

test('in a drag the arrows between the other cards stay, and after it the picture is the one found anew', () => {
  const draw = drawInTurn();
  const before = draw(chain);
  // The card between the ends of T0001 -> T0003 goes away: there is a shorter way now.
  const moved = applyCardOffsets(chain, new Map([[idOf(2), { dx: 900, dy: 0 }]]));
  const during = draw(moved, true);
  for (const { id, from, to } of before.edges.slice(chain.edges.length)) {
    assert.equal(lineOf(during, id) === lineOf(before, id), from !== idOf(2) && to !== idOf(2), id);
  }
  const after = draw(moved);
  assert.ok(lineOf(after, 'T0001->T0003:tree') !== lineOf(before, 'T0001->T0003:tree'));
  assert.deepStrictEqual(after, drawAnew(moved));
  assert.deepStrictEqual(draw(chain), before);
});

test('an arrow gives way to a card dragged over it, and goes along when both of its cards are dragged alike', () => {
  const draw = drawInTurn();
  const before = draw(chain);
  const id = 'T0001->T0003:tree';
  // A point of its way past the card between its ends.
  const x = drawnLine('', '', pathOf(before, id)).runs.find((run) => run.upright && run.end - run.start > 132)!.at;
  const [aside, two] = [chain.nodes.find((n) => n.id === idOf(6))!, chain.nodes.find((n) => n.id === idOf(2))!];
  // Over the arrow, beside the card it goes round.
  const over = applyCardOffsets(chain, new Map([[idOf(6), { dx: (x > two.x ? two.x + two.width + 4 : two.x - 4 - aside.width) - aside.x, dy: two.y - aside.y }]]));
  assert.ok(lineOf(draw(over, true), id) !== lineOf(before, id));

  draw(chain);
  const alike = applyCardOffsets(chain, new Map(CHAIN.map((n) => [idOf(n), { dx: 50, dy: -30 }])));
  const [a, b] = [before, draw(alike, true)].map((picture) => pathPoints(pathOf(picture, id)));
  assert.ok(a.every((value, i) => Math.abs(b[i] - value - (i % 2 === 0 ? 50 : -30)) < 0.01));
});

test('a card laid over an end of a link takes away its way, not its arrow', () => {
  const [one, three] = [1, 3].map((n) => chain.nodes.find((node) => node.id === idOf(n))!);
  const laid = applyCardOffsets(chain, new Map([[idOf(1), { dx: three.x - one.x, dy: three.y - one.y }]]));
  assert.ok(pathOf(drawAnew(laid), 'T0001->T0003:tree'));
});

test('a card with no free way into it takes a short arrow at once, without a search over the whole field', () => {
  const [two, three, four, five] = [2, 3, 4, 5].map((n) => chain.nodes.find((node) => node.id === idOf(n))!);
  const to = (n: typeof two, x: number, y: number) => [n.id, { dx: x - n.x, dy: y - n.y }] as const;
  // T0003 stands between two cards of a row, and a third one lies over its top.
  const beside = three.width + 24;
  const row = applyCardOffsets(chain, new Map([to(two, three.x - beside, three.y), to(four, three.x + beside, three.y), to(five, three.x + 10, three.y - three.height)]));
  // Cards spread far apart make the field large.
  const spread = Array.from({ length: 6 }, (_, i) => ({ ...three, id: `T010${i}`, x: 600 + i * 263, y: 1200 + i * 171 }));
  const started = performance.now();
  const all = drawAnew({ ...row, nodes: [...row.nodes, ...spread] });
  // The search over this field takes seconds, the rest a small part of one.
  assert.ok(performance.now() - started < 1500);
  assert.ok(pathOf(all, 'T0001->T0003:tree'));
});

test('in a drag an arrow that rounds a card closely stays while nothing moves by it', () => {
  const laid = applyCardOffsets(chain, new Map([[idOf(3), { dx: 200, dy: -200 }]]));
  // A card without links far from all others: its drag concerns no arrow.
  const withFar = (x: number): TicketLayoutResult => ({ ...laid, nodes: [...laid.nodes, { ...laid.nodes[0], id: idOf(9), x, y: 3000 }] });
  const draw = drawInTurn();
  const before = draw(withFar(3000));
  const close = pathPoints(pathOf(before, 'T0002->T0006:tree'));
  assert.ok(runsUnder(close, laid.nodes.find((n) => n.id === idOf(4))!), 'an arrow rounds a corner closely');
  assert.deepStrictEqual(draw(withFar(3100), true).edges, before.edges);
});
