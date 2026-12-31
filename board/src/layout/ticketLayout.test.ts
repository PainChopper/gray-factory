import assert from 'node:assert/strict';
import test from 'node:test';
import type { TicketLink } from '../model';
import { applyCardOffsets, branchIds, dragCards, type CardOffsets } from './cardDrags.ts';
import { curveTo, pathPoints, straightTo, type LinePath } from './linePath.ts';
import { crosses, drawnLine, runsUnder } from './openWay.ts';
import { CARD_H, CARD_W, moveLayout, PAD_X, PAD_Y, type LayoutPositionedNode, type LayoutRoutedEdge, type TicketLayoutResult } from './picture.ts';
import { straightTips, TIP } from './straightTips.ts';
import { computeLayoutStructuralKey, layoutTicketGraph, type LayoutTicketNodeInput } from './ticketLayout.ts';
import { hiddenLinks, type LayoutTicketEdgeInput } from './ticketLinks.ts';

function node(id: string): LayoutTicketNodeInput {
  return { id };
}

function edge(
  from: string,
  to: string,
  strength: LayoutTicketEdgeInput['strength'] = 'strong',
  direction: LayoutTicketEdgeInput['direction'] = 'back',
  sections: string[] = ['RequiredReads'],
): TicketLink {
  return { from, to, strength, direction, sections, mutual: false };
}

/** A link of a mutual dependency that points forward: the only arc with a label. */
function mutualArc(from: string, to: string): TicketLink {
  return { ...edge(from, to, 'weak', 'forward'), mutual: true };
}

/** The x of the vertical run of a side arc, on which it turns twice; a straight arrow has none. */
function laneOf({ kind, path: { pieces } }: LayoutRoutedEdge): number | undefined {
  const [, turn, run] = pieces;
  if (kind === 'tree' || pieces.length === 1) return undefined;
  assert.equal(turn.to.x, run.to.x, 'an arc runs up or down between its turns');
  return run.to.x;
}

function centerX(n: LayoutPositionedNode): number {
  return n.x + n.width / 2;
}

function byIdMap(nodes: readonly LayoutPositionedNode[]): Map<string, LayoutPositionedNode> {
  return new Map(nodes.map((n) => [n.id, n]));
}

function assertNoNodeOverlaps(nodes: readonly LayoutPositionedNode[]): void {
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      const separated =
        a.x + a.width <= b.x + 1e-6 ||
        b.x + b.width <= a.x + 1e-6 ||
        a.y + a.height <= b.y + 1e-6 ||
        b.y + b.height <= a.y + 1e-6;
      assert.ok(separated, `Nodes ${a.id} and ${b.id} overlap`);
    }
  }
}

test('WideFanWrapped aligns T0208 under T0206 and T0209 under T0207 with zero crossings or overlaps', () => {
  const nodes: LayoutTicketNodeInput[] = [
    node('T0200'),
    node('T0201'),
    node('T0202'),
    node('T0203'),
    node('T0204'),
    node('T0205'),
    node('T0206'),
    node('T0207'),
    node('T0208'),
    node('T0209'),
  ];
  const edges: LayoutTicketEdgeInput[] = [
    edge('T0200', 'T0201'),
    edge('T0200', 'T0202'),
    edge('T0200', 'T0203'),
    edge('T0200', 'T0204'),
    edge('T0200', 'T0205'),
    edge('T0200', 'T0206'),
    edge('T0200', 'T0207'),
    edge('T0206', 'T0208'),
    edge('T0207', 'T0209'),
  ];

  const result = layoutTicketGraph(nodes, edges);
  const map = byIdMap(result.nodes);

  const rows = new Set(nodes.slice(1, 8).map((n) => map.get(n.id)!.y));
  assert.ok(rows.size > 1, 'the children of T0200 wrap');
  assertNoNodeOverlaps(result.nodes);

  const t0206 = map.get('T0206')!;
  const t0207 = map.get('T0207')!;
  const t0208 = map.get('T0208')!;
  const t0209 = map.get('T0209')!;

  assert.ok(t0207.x < t0206.x, `Expected T0207.x (${t0207.x}) < T0206.x (${t0206.x})`);
  assert.ok(Math.abs(centerX(t0209) - centerX(t0207)) < 1e-6, 'T0209 center must align with T0207 center');
  assert.ok(Math.abs(centerX(t0208) - centerX(t0206)) < 1e-6, 'T0208 center must align with T0206 center');
  assert.ok(t0209.x + t0209.width < t0208.x, 'Downward child edges T0207->T0209 and T0206->T0208 must not cross');

  // Verify no crossings among rank-2 outgoing edges from layer 1 to layer 2.
  const childEdges = result.edges.filter((e) => e.to === 'T0208' || e.to === 'T0209');
  assert.strictEqual(childEdges.length, 2);
  let crossings = 0;
  for (let i = 0; i < childEdges.length; i++) {
    for (let j = i + 1; j < childEdges.length; j++) {
      const e1 = childEdges[i];
      const e2 = childEdges[j];
      const u1 = centerX(map.get(e1.from)!);
      const v1 = centerX(map.get(e1.to)!);
      const u2 = centerX(map.get(e2.from)!);
      const v2 = centerX(map.get(e2.to)!);
      if ((u1 < u2 && v1 > v2) || (u1 > u2 && v1 < v2)) crossings++;
    }
  }
  assert.strictEqual(crossings, 0);
});

/** Every line of the tree leaves the bottom of a card in its middle, comes into the top of another one, and goes under no card and near no edge of the canvas. */
function assertTreeLinesInSight({ nodes, edges, left, top, width, height }: TicketLayoutResult): void {
  const map = byIdMap(nodes);
  for (const { id, from, to, path } of edges.filter((e) => e.kind === 'tree')) {
    const [u, v] = [map.get(from)!, map.get(to)!];
    assert.deepStrictEqual(pathEnds(path), [centerX(u), u.y + u.height, centerX(v), v.y], id);
    const points = pathPoints(path);
    for (let i = 0; i + 3 < points.length; i += 2) {
      const [x1, y1, x2, y2] = points.slice(i, i + 4);
      const hit = nodes.find((n) => Math.max(x1, x2) > n.x && Math.min(x1, x2) < n.x + n.width && Math.max(y1, y2) > n.y && Math.min(y1, y2) < n.y + n.height);
      assert.equal(hit?.id, undefined, `${id} goes under ${hit?.id}`);
      assert.ok(x2 >= left + PAD_X - 1e-6 && x2 <= left + width - PAD_X && y2 >= top + PAD_Y && y2 <= top + height - PAD_Y, `${id} is near the edge of the canvas`);
    }
  }
}

/** T0001 over a fan of tickets, each of them with a ticket under it: the lines out of the upper rows pass the lower ones. */
const fans: { name: string; size: number; rows: number; below: (i: number) => string; edges: TicketLink[] }[] = [
  { name: 'with a ticket of its own under each card', size: 9, rows: 3, below: (i) => `T00${21 + i}`, edges: [] },
  { name: 'wider than all that is under it', size: 6, rows: 2, below: () => 'T0021', edges: [] },
  { name: 'moved left by a neighbour with a forward link', size: 6, rows: 2, below: () => 'T0021', edges: [edge('T0001', 'T0031'), edge('T0031', 'T0032'), edge('T0031', 'T0033'), edge('T0031', 'T0013', 'weak', 'forward')] },
  { name: 'moved right by a neighbour with a forward link', size: 6, rows: 2, below: () => 'T0021', edges: [edge('T0001', 'T0002'), edge('T0002', 'T0003'), edge('T0002', 'T0004'), edge('T0011', 'T0002', 'weak', 'forward')] },
];

for (const { name, size, rows, below, edges } of fans) {
  test(`the lines into and out of a wrapped fan, ${name}, go past its cards and do not cross each other below it`, () => {
    const fanIds = Array.from({ length: size }, (_, i) => `T00${11 + i}`);
    const links = [...fanIds.flatMap((id, i) => [edge('T0001', id), edge(id, below(i))]), ...edges];
    const result = layoutTicketGraph([...new Set(links.flatMap(({ from, to }) => [from, to]))].sort().map(node), links);
    assert.equal(new Set(fanIds.map((id) => byIdMap(result.nodes).get(id)!.y)).size, rows, 'the rows of the fan');
    for (const link of edges.filter((e) => e.direction === 'forward')) assert.equal(gapBetween(result, link.from, link.to), 72);
    assertTreeLinesInSight(result);
    assertTreeLinesInSight(moveLayout(result, { x: -300, y: 70 }));
    for (const { id, path } of result.edges.filter((e) => e.from === 'T0001' && fanIds.includes(e.to))) {
      const corners = [path.start, ...path.pieces.map(({ to }) => to)];
      assert.ok(corners.every((p, i) => i === 0 || p.x === corners[i - 1].x || p.y === corners[i - 1].y), `${id} is right-angled`);
    }
    const out = result.edges.filter((e) => fanIds.includes(e.from) && e.kind === 'tree').map((e) => drawnLine(e.from, e.to, e.path));
    assert.equal(out.length, fanIds.length);
    for (const a of out) for (const b of out) assert.ok(a === b || a.to === b.to || !crosses(a, b), `${a.from}->${a.to} crosses ${b.from}->${b.to}`);
  });
}

/** T0001 over a chain down to T0021, and over tickets that go on to T0021 as well: these stand right over it, rows below T0001. */
function betweenTwo(ids: readonly string[], more: TicketLink[] = []) {
  const chain = [edge('T0001', 'T0002'), edge('T0002', 'T0003'), edge('T0003', 'T0004'), edge('T0004', 'T0021')];
  const links = [...chain, ...ids.flatMap((id) => [edge('T0001', id), edge(id, 'T0021')]), ...more];
  const result = layoutTicketGraph([...new Set(links.flatMap(({ from, to }) => [from, to]))].sort().map(node), links);
  const map = byIdMap(result.nodes);
  return { result, map, rows: new Set(ids.map((id) => map.get(id)!.y)).size };
}

const nine = Array.from({ length: 9 }, (_, i) => `T00${11 + i}`);

test('many tickets with the same links stand as a block, and their arrows share one way to it and out of it', () => {
  const { result, map, rows } = betweenTwo(nine);

  assert.equal(rows, 3);
  assert.deepStrictEqual(nine.map((id) => map.get(id)!.x), [0, 1, 2].flatMap(() => ['T0011', 'T0012', 'T0013'].map((id) => map.get(id)!.x)), 'by number, row by row');
  assert.ok(nine.every((id) => map.get(id)!.primaryParentId === 'T0001'));
  assertNoNodeOverlaps(result.nodes);
  assertTreeLinesInSight(result);
  const into = result.edges.filter((e) => e.from === 'T0001' && nine.includes(e.to));
  const out = result.edges.filter((e) => nine.includes(e.from));
  assert.deepStrictEqual([into.map((e) => e.to), out.map((e) => `${e.from} ${e.to} ${e.kind}`)], [nine, nine.map((id) => `${id} T0021 tree`)], 'every card has its own arrows');
  // From T0001 the ways go apart only over the cards, and to T0021 they are one again under them.
  const over = map.get('T0011')!.y - 22;
  const under = map.get('T0019')!.y + CARD_H + 28;
  const shared = (e: LayoutRoutedEdge, isShared: (y: number) => boolean) => JSON.stringify([e.path.start, ...e.path.pieces.map(({ to }) => to)].filter(({ y }) => isShared(y)));
  assert.equal(new Set(into.map((e) => shared(e, (y) => y < over))).size, 1);
  assert.equal(new Set(out.map((e) => shared(e, (y) => y >= under))).size, 1);
});

test('a long line from right over a block passes it beside its cards', () => {
  const aside = [edge('T0005', 'T0006'), edge('T0006', 'T0007'), edge('T0007', 'T0008'), edge('T0008', 'T0031'), edge('T0001', 'T0031')];
  const links = [...nine.flatMap((id) => [edge('T0001', id), edge('T0002', id), edge(id, 'T0021')]), ...aside];
  const { nodes, edges } = layoutTicketGraph(['T0001', 'T0002', 'T0005', 'T0006', 'T0007', 'T0008', ...nine, 'T0021', 'T0031'].map(node), links);
  const line = pathPoints(edges.find((e) => e.id === 'T0001->T0031:tree')!.path);

  assert.equal(new Set(nodes.filter((n) => nine.includes(n.id)).map((n) => n.y)).size, 3);
  assert.deepStrictEqual(nodes.filter((n) => nine.includes(n.id) && runsUnder(line, n)), []);
});

test('two tickets of a block with a forward link stand apart, as in a fan, and a straight arrow joins them', () => {
  const { result, map } = betweenTwo(nine, [edge('T0015', 'T0014', 'weak', 'forward')]);
  const gap = (left: string, right: string) => map.get(right)!.x - map.get(left)!.x - CARD_W;
  const arrow = result.edges.find((e) => e.kind === 'forward')!;

  assert.deepStrictEqual([gap('T0014', 'T0015'), gap('T0011', 'T0012'), gap('T0012', 'T0013')], [72, 72, 20]);
  assert.equal(arrow.path.pieces.length, 1);
  assertTreeLinesInSight(result);
});

test('a block follows on a block, and each card has the parent of its own links', () => {
  const [upper, lower] = [1, 2].map((tens) => Array.from({ length: 5 }, (_, i) => `T00${tens}${i}`));
  const into = upper.flatMap((id) => [edge('T0001', id), edge('T0002', id)]);
  const between = upper.flatMap((id) => lower.map((to) => edge(id, to, to === 'T0020' && id !== 'T0011' ? 'weak' : 'strong')));
  const links = [...into, ...between, ...lower.map((id) => edge(id, 'T0041'))];
  const result = layoutTicketGraph(['T0001', 'T0002', ...upper, ...lower, 'T0041'].map(node), links);
  const map = byIdMap(result.nodes);

  assertNoNodeOverlaps(result.nodes);
  assertTreeLinesInSight(result);
  assert.equal(result.edges.length, links.length);
  for (const five of [upper, lower]) assert.equal(new Set(five.map((id) => map.get(id)!.y)).size, 2);
  assert.deepStrictEqual(lower.map((id) => map.get(id)!.primaryParentId), ['T0011', 'T0014', 'T0014', 'T0014', 'T0014']);
});

test('tickets right under their only parent are all cards of its fan, also when many of them have the same child', () => {
  const leaves = ['T0031', 'T0032', 'T0033', 'T0034'];
  const links = [...nine.flatMap((id) => [edge('T0001', id), edge(id, 'T0021')]), ...leaves.map((id) => edge('T0001', id))];
  const { nodes } = layoutTicketGraph(['T0001', ...nine, ...leaves, 'T0021'].map(node), links);
  const cards = nodes.filter((n) => nine.includes(n.id) || leaves.includes(n.id));

  assert.equal(new Set(cards.map((n) => n.x)).size, 3);
  assert.equal(new Set(cards.map((n) => n.y)).size, 5);
  assertNoNodeOverlaps(nodes);
});

test('a block does not get into the fan of a parent', () => {
  const leaves = ['T0031', 'T0032', 'T0033', 'T0034', 'T0035'];
  const links = [...nine.flatMap((id) => [edge('T0001', id), edge('T0002', id), edge(id, 'T0021')]), ...leaves.map((id) => edge('T0001', id))];
  const { nodes, width } = layoutTicketGraph(['T0001', 'T0002', ...nine, ...leaves, 'T0021'].map(node), links);
  const columns = (ids: readonly string[]) => new Set(nodes.filter((n) => ids.includes(n.id)).map((n) => n.x)).size;

  assert.deepStrictEqual([columns(nine), columns(leaves), columns([...nine, ...leaves])], [3, 3, 6]);
  assert.ok(width < 7 * (CARD_W + 24), 'the columns of the fan are not as wide as the block');
  assertNoNodeOverlaps(nodes);
});

test('tickets with a block as their only child wrap into a fan over it', () => {
  const upper = ['T0011', 'T0012', 'T0013', 'T0014', 'T0015'];
  const lower = ['T0021', 'T0022', 'T0023', 'T0024', 'T0025'];
  const links = [...upper.flatMap((id) => [edge('T0001', id), ...lower.map((to) => edge(id, to))]), ...lower.map((id) => edge(id, 'T0031'))];
  const { nodes } = layoutTicketGraph(['T0001', ...upper, ...lower, 'T0031'].map(node), links);
  const map = byIdMap(nodes);
  /** The column and the row of every card, counted from the first one. */
  const grid = (ids: readonly string[]) => {
    const cards = ids.map((id) => map.get(id)!);
    const xs = [...new Set(cards.map((n) => n.x))].sort((a, b) => a - b);
    const ys = [...new Set(cards.map((n) => n.y))].sort((a, b) => a - b);
    return cards.map((n) => `${xs.indexOf(n.x)}:${ys.indexOf(n.y)}`);
  };
  const threeAndTwo = ['0:0', '1:0', '2:0', '0:1', '1:1'];

  assert.deepStrictEqual([grid(upper), grid(lower)], [threeAndTwo, threeAndTwo]);
  assert.ok(Math.max(...upper.map((id) => map.get(id)!.y + CARD_H)) < Math.min(...lower.map((id) => map.get(id)!.y)), 'the block is under the fan');
  assertNoNodeOverlaps(nodes);
});

/** What keeps the tickets between two others in one row. */
const oneRow: { name: string; ids: string[]; more?: TicketLink[] }[] = [
  { name: 'four of them', ids: nine.slice(0, 4) },
  { name: 'five, one of them with another parent', ids: nine.slice(0, 5), more: [edge('T0005', 'T0015')] },
  { name: 'five, one of them with another child', ids: nine.slice(0, 5), more: [edge('T0015', 'T0022'), edge('T0004', 'T0022')] },
];

for (const { name, ids, more } of oneRow) {
  test(`tickets between the same two stay in one row: ${name}`, () => {
    assert.equal(betweenTwo(ids, more).rows, 1);
  });
}

test('tickets of the same two parents with nothing after them stay in one row', () => {
  const { nodes } = layoutTicketGraph(['T0001', 'T0002', ...nine].map(node), nine.flatMap((id) => [edge('T0001', id), edge('T0002', id)]));
  assert.equal(new Set(nodes.filter((n) => nine.includes(n.id)).map((n) => n.y)).size, 1);
});

test('a ticket stands right over its children, and belongs to the branch of its strong link', () => {
  // T0002 could stand two rows higher; T0005 relies weakly on T0004, which is nearer to it than T0001.
  const { nodes } = layoutTicketGraph(
    ['T0001', 'T0002', 'T0003', 'T0004', 'T0005', 'T0006'].map(node),
    [edge('T0001', 'T0003'), edge('T0003', 'T0004'), edge('T0004', 'T0006'), edge('T0001', 'T0002'), edge('T0002', 'T0006'), edge('T0002', 'T0005'), edge('T0004', 'T0005', 'weak')],
  );
  const map = byIdMap(nodes);
  assert.equal(map.get('T0002')!.y, map.get('T0004')!.y);
  assert.deepStrictEqual(nodes.map((n) => n.primaryParentId), [null, 'T0001', 'T0001', 'T0003', 'T0002', 'T0004']);
});

test('20-ticket linear chain assigns 20 strictly descending ranks and consistent vertical geometry', () => {
  const nodes: LayoutTicketNodeInput[] = Array.from({ length: 20 }, (_, i) =>
    node(`T${String(301 + i).padStart(4, '0')}`),
  );
  const edges: LayoutTicketEdgeInput[] = Array.from({ length: 19 }, (_, i) =>
    edge(`T${String(301 + i).padStart(4, '0')}`, `T${String(302 + i).padStart(4, '0')}`),
  );

  const result = layoutTicketGraph(nodes, edges);
  const map = byIdMap(result.nodes);

  assert.strictEqual(result.nodes.length, 20);
  assert.strictEqual(result.edges.length, 19);
  assert.ok(result.edges.every((e) => e.kind === 'tree'));
  assert.strictEqual(result.height, 20 * 132 + 19 * 54 + 24 * 2);

  const baseX = map.get('T0301')!.x;
  for (let i = 0; i < 20; i++) {
    const cur = map.get(`T${String(301 + i).padStart(4, '0')}`)!;
    assert.strictEqual(cur.x, baseX);
    if (i > 0) {
      const prev = map.get(`T${String(300 + i).padStart(4, '0')}`)!;
      assert.ok(cur.y > prev.y);
    }
  }
});

test('independent trees start at the same top row even when there are enough roots to wrap a fan', () => {
  const rootIds = ['T0001', 'T0002', 'T0003', 'T0004', 'T0005', 'T0006'];
  const nodes = [...rootIds, 'T0007', 'T0008'].map((id) => node(id));
  const edges = [edge('T0001', 'T0007'), edge('T0006', 'T0008')];

  const result = layoutTicketGraph(nodes, edges);
  const positions = byIdMap(result.nodes);
  const rootY = positions.get(rootIds[0])!.y;

  assert.ok(rootIds.every((id) => positions.get(id)!.y === rootY));
  assert.strictEqual(result.edges.length, edges.length);
  assertNoNodeOverlaps(result.nodes);
});

test('both links into a ticket with two parents are of one kind', () => {
  const nodes = [node('T0001'), node('T0002'), node('T0003')];

  const result = layoutTicketGraph(nodes, [edge('T0001', 'T0003'), edge('T0002', 'T0003', 'weak')]);

  assert.deepStrictEqual(
    result.edges.map((e) => `${e.from}->${e.to} ${e.kind}`),
    ['T0001->T0003 tree', 'T0002->T0003 tree'],
  );
});

test('transitive reduction does not draw a redundant shortcut', () => {
  const nodes = [node('T0001'), node('T0002'), node('T0003')];
  const edges = [edge('T0001', 'T0002'), edge('T0002', 'T0003'), edge('T0001', 'T0003', 'weak')];

  const result = layoutTicketGraph(nodes, edges);

  assert.deepStrictEqual(
    result.edges.map((e) => `${e.from}->${e.to}`),
    ['T0001->T0002', 'T0002->T0003'],
  );
});

test('a forward mention is a calm forward arc without breaking rank order', () => {
  const nodes = [node('T0001'), node('T0002'), node('T0003')];
  const edges = [
    edge('T0001', 'T0002'),
    edge('T0002', 'T0003'),
    edge('T0003', 'T0002', 'weak', 'forward', ['Inputs']),
  ];

  const result = layoutTicketGraph(nodes, edges);
  const map = byIdMap(result.nodes);

  assert.ok(result.edges.every((e) => e.kind !== 'cycle'));
  assert.deepStrictEqual(result.cycleNodeIds, []);
  assert.strictEqual(map.get('T0003')!.hasCycle, false);
  assert.ok(map.get('T0001')!.y < map.get('T0002')!.y);
  assert.ok(map.get('T0002')!.y < map.get('T0003')!.y);

  const arc = result.edges.find((e) => e.kind === 'forward');
  assert.ok(arc);
  assert.strictEqual(arc.from, 'T0003');
  assert.strictEqual(arc.to, 'T0002');
});

test('a mutual dependency stays a cycle', () => {
  const nodes = [node('T0001'), node('T0002')];
  const edges = [
    { ...edge('T0001', 'T0002'), mutual: true },
    { ...edge('T0002', 'T0001', 'strong', 'forward'), mutual: true },
  ];

  const result = layoutTicketGraph(nodes, edges);

  assert.deepStrictEqual(result.cycleNodeIds, ['T0001', 'T0002']);
  assert.ok(result.nodes.every((n) => n.hasCycle));
  assert.strictEqual(result.edges.filter((e) => e.kind === 'cycle').length, 1);
});

test('a forward arc has no label and keeps no room for one', () => {
  const nodes = ['T0001', 'T0002', 'T0003', 'T0004'].map((id) => node(id));
  const chain = [edge('T0001', 'T0002'), edge('T0002', 'T0003'), edge('T0003', 'T0004')];
  const arcs = [edge('T0003', 'T0001', 'weak', 'forward'), edge('T0004', 'T0002', 'weak', 'forward')];

  const result = layoutTicketGraph(nodes, [...chain, ...arcs]);
  const [inner, outer] = result.edges.filter((e) => e.kind === 'forward').map((e) => laneOf(e)!).sort((a, b) => a - b);

  assert.ok(result.edges.every((e) => e.labelPos === undefined));
  // The arcs share a height, so the second one stands a line gap away, and the canvas ends right after it.
  assert.strictEqual(outer - inner, 12);
  assert.strictEqual(result.width, outer + 8);
});

test('every arc label sits against the vertical run of its own arc, clear of cards and of other labels', () => {
  const nodes = ['T0001', 'T0002', 'T0003', 'T0004', 'T0005'].map((id) => node(id));
  const chain = [edge('T0001', 'T0002'), edge('T0002', 'T0003'), edge('T0003', 'T0004'), edge('T0004', 'T0005')];
  const arcs = [
    mutualArc('T0003', 'T0001'),
    mutualArc('T0004', 'T0002'),
    mutualArc('T0005', 'T0003'),
    mutualArc('T0002', 'T0001'),
  ];

  const result = layoutTicketGraph(nodes, [...chain, ...arcs]);
  const labels = result.edges.filter((e) => e.kind === 'cycle').map((e) => ({ laneX: laneOf(e)!, ...e.labelPos! }));
  const cardsRight = Math.max(...result.nodes.map((n) => n.x + n.width));

  assert.strictEqual(labels.length, arcs.length);
  for (const label of labels) {
    assert.strictEqual(label.x, label.laneX + 5);
    assert.ok(label.laneX > cardsRight);
    assert.ok(label.x + 80 < result.width);
  }
  for (const a of labels) {
    for (const b of labels) {
      if (a !== b) assert.ok(Math.abs(a.x - b.x) >= 85 || Math.abs(a.y - b.y) >= 14, `labels collide at ${a.x},${a.y}`);
    }
  }
});

/** The vertical run of every arc, and the label if it has one, stay off the cards; the label box is the one the layout reserves. */
function assertArcsClearOfCards(result: ReturnType<typeof layoutTicketGraph>): void {
  const map = byIdMap(result.nodes);
  for (const arc of result.edges) {
    const lane = laneOf(arc);
    if (lane === undefined) continue;
    const u = map.get(arc.from)!;
    const v = map.get(arc.to)!;
    const [x1, y1, x2, y2] = pathEnds(arc.path);
    assert.deepStrictEqual([x1, x2], [u.x + u.width, v.x + v.width], 'an arc ties the right edges of its cards');
    const heights = [y1, ...arc.path.pieces.map(({ to }) => to.y)];
    assert.ok(heights.every((y, i) => i === 0 || (y2 - y1) * (y - heights[i - 1]) >= 0), 'an arc does not turn back');
    const top = Math.min(u.y, v.y) + u.height * 0.35;
    const bottom = Math.max(u.y, v.y) + u.height * 0.45;
    const label = arc.labelPos;
    for (const c of result.nodes) {
      const lineHits = c.x <= lane && lane <= c.x + c.width && c.y < bottom && c.y + c.height > top;
      const labelHits =
        label !== undefined && c.x < label.x + 84 && c.x + c.width > label.x && c.y < label.y + 7 && c.y + c.height > label.y - 7;
      assert.ok(!lineHits && !labelHits, `arc ${arc.from}->${arc.to} runs over ${c.id}`);
    }
  }
}

const trunk = [edge('T0001', 'T0002'), edge('T0002', 'T0003')];

/** An arc goes right after `besideId`, although other cards reach further right at other heights. */
const nearArcCases = [
  {
    name: 'separate trees outside the height of an arc do not push it away',
    ids: ['T0001', 'T0002', 'T0003', 'T0007', 'T0008', 'T0009'],
    edges: [...trunk, edge('T0003', 'T0002', 'weak', 'forward')],
    besideId: 'T0002',
  },
  {
    name: 'a far branch of the same tree outside the height of an arc does not push it away',
    ids: ['T0001', 'T0002', 'T0003', 'T0004', 'T0005', 'T0006'],
    edges: [
      ...trunk,
      edge('T0003', 'T0004'),
      edge('T0003', 'T0005'),
      edge('T0003', 'T0006'),
      edge('T0002', 'T0001', 'weak', 'forward'),
    ],
    besideId: 'T0001',
  },
  {
    name: 'an arc steps over a card standing close to the right at its height, line and label',
    ids: ['T0001', 'T0002', 'T0003', 'T0004', 'T0007', 'T0008', 'T0009'],
    edges: [...trunk, edge('T0001', 'T0004'), mutualArc('T0003', 'T0002')],
    besideId: 'T0004',
  },
];

for (const { name, ids, edges, besideId } of nearArcCases) {
  test(name, () => {
    const result = layoutTicketGraph(
      ids.map((id) => node(id)),
      edges,
    );
    const beside = byIdMap(result.nodes).get(besideId)!;
    const lane = result.edges.map(laneOf).find((x) => x !== undefined)!;

    // The two cards of an arc may differ by a fraction of a pixel after relaxation.
    assert.ok(Math.abs(lane - (beside.x + beside.width + 22)) < 1, `lane at ${lane}, card ends at ${beside.x + beside.width}`);
    assert.ok(result.nodes.some((n) => n.x > lane), 'the scenario needs a card further right');
    assertArcsClearOfCards(result);
  });
}

test('empty task returns empty layout with positive dimensions', () => {
  const result = layoutTicketGraph([], []);

  assert.deepStrictEqual(result.nodes, []);
  assert.deepStrictEqual(result.edges, []);
  assert.ok(result.width > 0);
  assert.ok(result.height > 0);
  assert.deepStrictEqual(result.cycleNodeIds, []);
});

test('computeLayoutStructuralKey ignores the order of tickets and changes with the links', () => {
  const nodes = [node('T0001'), node('T0002')];
  const edges = [edge('T0001', 'T0002')];

  const key = computeLayoutStructuralKey(nodes, edges);

  assert.strictEqual(computeLayoutStructuralKey([...nodes].reverse(), edges), key);
  assert.notStrictEqual(computeLayoutStructuralKey(nodes, []), key);
});

/** A tree of three, a second branch and a forward arc from T0002 to T0004. */
function dragSample() {
  return layoutTicketGraph(
    ['T0001', 'T0002', 'T0003', 'T0004'].map((id) => node(id)),
    [edge('T0001', 'T0002'), edge('T0002', 'T0003'), edge('T0001', 'T0004'), edge('T0002', 'T0004', 'weak', 'forward')],
  );
}

/** The first and the last point of a path. */
function pathEnds({ start, pieces }: LinePath): number[] {
  const end = pieces.at(-1)!.to;
  return [start.x, start.y, end.x, end.y];
}

test('without a moved card the layout is returned as it is', () => {
  const layout = dragSample();
  assert.equal(applyCardOffsets(layout, new Map()), layout);
  assert.equal(applyCardOffsets(layout, new Map([['T0003', { dx: 0, dy: 0 }], ['T0999', { dx: 5, dy: 5 }]])), layout);
});

test('links of a dragged card start and end on its new edges and the other tree links stay', () => {
  const layout = dragSample();
  const moved = applyCardOffsets(layout, new Map([['T0002', { dx: 400, dy: 300 }]]));
  const card = byIdMap(moved.nodes).get('T0002')!;
  const path = (id: string) => moved.edges.find((e) => e.id === id)!.path;
  assert.deepStrictEqual(pathEnds(path('T0001->T0002:tree')).slice(2), [centerX(card), card.y]);
  assert.deepStrictEqual(pathEnds(path('T0002->T0003:tree')).slice(0, 2), [centerX(card), card.y + card.height]);
  assert.deepStrictEqual(path('T0001->T0004:tree'), layout.edges.find((e) => e.id === 'T0001->T0004:tree')!.path);
  const arc = moved.edges.find((e) => e.kind === 'forward')!;
  const other = byIdMap(moved.nodes).get('T0004')!;
  assert.ok(laneOf(arc)! > card.x + card.width && laneOf(arc)! > other.x + other.width);
  assert.ok(moved.left + moved.width > card.x + card.width && moved.top + moved.height > card.y + card.height);
});

test('a branch drag keeps the places of the branch relative to each other, and the canvas grows left and up with it', () => {
  const layout = dragSample();
  const { x, y } = byIdMap(layout.nodes).get('T0002')!;
  const offsets: CardOffsets = dragCards(layout.nodes, new Map(), branchIds(layout.nodes, 'T0002'), 'T0002', { x: x - 10_000, y: y - 10_000 });
  assert.deepStrictEqual([...offsets.keys()].sort(), ['T0002', 'T0003']);
  const before = byIdMap(layout.nodes);
  const moved = applyCardOffsets(layout, offsets);
  const after = byIdMap(moved.nodes);
  for (const axis of ['x', 'y'] as const) {
    for (const id of ['T0002', 'T0003']) assert.ok(Math.abs(after.get(id)![axis] - before.get(id)![axis] + 10_000) < 1e-6);
  }
  assert.deepStrictEqual([layout.left, layout.top], [0, 0]);
  assert.ok(moved.left < -9_000 && moved.top < -9_000);
  for (const n of moved.nodes) assert.ok(n.x + n.width < moved.left + moved.width && n.y + n.height < moved.top + moved.height);
  const link = (l: typeof layout) => l.edges.find((e) => e.id === 'T0002->T0003:tree')!.path;
  assert.equal(pathEnds(link(moved))[0], pathEnds(link(layout))[0] + offsets.get('T0002')!.dx);
});

/** T0001 with the children `ids`, and a forward mention between two of them. */
function row(ids: string[], from: string, to: string) {
  return layoutTicketGraph(
    ['T0001', ...ids].map((id) => node(id)),
    [...ids.map((id) => edge('T0001', id)), edge(from, to, 'weak', 'forward')],
  );
}

/** The free room between two cards of one row. */
function gapBetween(result: ReturnType<typeof layoutTicketGraph>, a: string, b: string): number {
  const [left, right] = [a, b].map((id) => byIdMap(result.nodes).get(id)!).sort((u, v) => u.x - v.x);
  return right.x - left.x - left.width;
}

/** How far the middle between T0002 and T0003 is from the middle of their parent. */
function middleFromParent({ nodes }: TicketLayoutResult): number {
  const map = byIdMap(nodes);
  return (centerX(map.get('T0002')!) + centerX(map.get('T0003')!)) / 2 - centerX(map.get('T0001')!);
}

function forwardArc(result: ReturnType<typeof layoutTicketGraph>) {
  return result.edges.find((e) => e.kind === 'forward')!;
}

for (const [way, from, to] of [['left', 'T0003', 'T0002'], ['right', 'T0002', 'T0003']]) {
  test(`neighbours in a row move apart for a straight arrow that points ${way}`, () => {
    const result = row(['T0002', 'T0003'], from, to);
    const map = byIdMap(result.nodes);
    const [u, v] = [map.get(from)!, map.get(to)!];
    const [x1, y1, x2, y2] = pathEnds(forwardArc(result).path);

    assert.strictEqual(gapBetween(result, from, to), 72);
    const close = layoutTicketGraph(['T0001', 'T0002', 'T0003'].map(node), [edge('T0001', 'T0002'), edge('T0001', 'T0003')]);
    assert.ok(Math.abs(middleFromParent(result) - middleFromParent(close)) < 1e-6, 'half to each side');
    assert.strictEqual(laneOf(forwardArc(result)), undefined);
    assert.strictEqual(y1, y2);
    assert.deepStrictEqual([x1, x2], u.x > v.x ? [u.x, v.x + v.width] : [u.x + u.width, v.x]);
  });
}

test('with a card between its ends a forward arc goes round, and the row keeps its gaps', () => {
  const result = row(['T0002', 'T0003', 'T0004'], 'T0004', 'T0002');

  assert.ok(laneOf(forwardArc(result)) !== undefined);
  assert.deepStrictEqual([gapBetween(result, 'T0002', 'T0003'), gapBetween(result, 'T0003', 'T0004')], [24, 24]);
});

test('neighbours in a wrapped fan move apart too', () => {
  const ids = ['T0002', 'T0003', 'T0004', 'T0005', 'T0006'];
  const result = row(ids, 'T0003', 'T0002');

  assert.strictEqual(gapBetween(result, 'T0002', 'T0003'), 72);
  assert.strictEqual(gapBetween(result, 'T0003', 'T0004'), 20);
  assert.strictEqual(laneOf(forwardArc(result)), undefined);
});

test('a straight arrow keeps off the heights at which side arcs use the same card edge', () => {
  const nodes = ['T0001', 'T0002', 'T0003', 'T0004'].map((id) => node(id));
  const result = layoutTicketGraph(nodes, [
    edge('T0001', 'T0002'),
    edge('T0001', 'T0003'),
    edge('T0003', 'T0004'),
    edge('T0003', 'T0002', 'weak', 'forward'),
    edge('T0004', 'T0002', 'weak', 'forward'),
  ]);
  const card = byIdMap(result.nodes).get('T0002')!;
  const arrow = result.edges.find((e) => e.from === 'T0003' && e.kind === 'forward')!;
  const height = pathEnds(arrow.path)[1];

  assert.strictEqual(laneOf(arrow), undefined);
  for (const used of [0.35, 0.45]) assert.ok(Math.abs(height - (card.y + card.height * used)) >= 20);
});

test('a drag into a row and out of it switches between the straight arrow and the side arc', () => {
  const layout = row(['T0002', 'T0003', 'T0004'], 'T0004', 'T0002');
  const map = byIdMap(layout.nodes);
  const beside = map.get('T0002')!.x + 220 + 40 - map.get('T0004')!.x;
  const lane = (dx: number, dy: number) =>
    laneOf(forwardArc(applyCardOffsets(layout, new Map([['T0004', { dx, dy }], ['T0003', { dx: 900, dy: 0 }]]))));

  assert.strictEqual(lane(beside, 0), undefined);
  assert.strictEqual(lane(beside, 40), undefined);
  assert.ok(lane(beside, 100) !== undefined, 'apart in height');
  assert.ok(lane(beside - 30, 0) !== undefined, 'no room for an arrow');
  assert.ok(laneOf(forwardArc(applyCardOffsets(layout, new Map([['T0004', { dx: 500, dy: 0 }], ['T0003', { dx: 0, dy: 1 }]])))) !== undefined, 'a card between');
});

test('a spread row takes the lines passing through it along, so no card slides onto one', () => {
  // The long line T0003 -> T0006 passes the row of T0004 and T0005.
  const result = layoutTicketGraph(
    ['T0001', 'T0002', 'T0003', 'T0004', 'T0005', 'T0006'].map((id) => node(id)),
    [
      edge('T0001', 'T0002'),
      edge('T0001', 'T0003'),
      edge('T0003', 'T0004'),
      edge('T0002', 'T0005'),
      edge('T0005', 'T0006'),
      edge('T0003', 'T0006'),
      edge('T0005', 'T0004', 'weak', 'forward'),
    ],
  );
  assert.strictEqual(laneOf(forwardArc(result)), undefined);
  // The point of a long line in a row is where one curve of its path ends and the next one begins.
  const passes = result.edges.filter((e) => e.kind === 'tree').flatMap(({ from, to, path }) => path.pieces.slice(0, -1).map((piece) => ({ line: `${from}->${to}`, ...piece.to })));
  assert.deepStrictEqual(passes.map(({ line }) => line), ['T0003->T0006']);
  for (const { line, x, y } of passes) {
    const hit = result.nodes.find((n) => x > n.x && x < n.x + n.width && y >= n.y && y <= n.y + n.height);
    assert.strictEqual(hit, undefined, `${line} goes through ${hit?.id}`);
  }
});

/** The points of the last piece of a path that are no farther than the tip from its end, against the straight line through it. */
function strayAtTip(path: LinePath): number {
  const points = pathPoints(path);
  const [x, y] = points.slice(-2);
  let stray = 0;
  for (let i = points.length - 4; i >= 0 && Math.hypot(points[i] - x, points[i + 1] - y) <= 15; i -= 2) stray = Math.max(stray, Math.abs(points[i] - x));
  return stray;
}

// The card stands about as high as the source of its arrow and far to a side; `dy` is from the top of one to the top of the other.
// `loop` is how far above the straight piece the curve aims from, where the loop is wider than the plain curve.
for (const [name, dy, loop] of [['a little below', CARD_H + 20, 110], ['above', -150, undefined]] as const) {
  test(`the arrow into a card dragged far aside and ${name} its source ends with a straight piece down`, () => {
    const layout = dragSample();
    const map = byIdMap(layout.nodes);
    const [u, v] = [map.get('T0001')!, map.get('T0002')!];
    const moved = applyCardOffsets(layout, new Map([['T0002', { dx: u.x - 500 - v.x, dy: u.y + dy - v.y }]]));
    const drawn = straightTips(moved);
    const card = byIdMap(drawn.nodes).get('T0002')!;
    const path = drawn.edges.find((e) => e.id === 'T0001->T0002:tree')!.path;
    const [curve, tip] = path.pieces.slice(-2);
    assert.deepStrictEqual([curve.to, tip], [{ x: centerX(card), y: card.y - 15 }, straightTo(centerX(card), card.y)]);
    assert.ok(strayAtTip(path) < 0.01);
    if (loop) assert.deepStrictEqual(curve.bends[1], { x: centerX(card), y: card.y - 15 - loop });
    // It comes to the straight piece from above, and the canvas holds all of it.
    const points = pathPoints(path);
    assert.ok(points.every((value, i) => i % 2 === 0 || value >= drawn.top + PAD_Y - 1e-6));
    assert.deepStrictEqual(pathEnds(path), pathEnds(moved.edges.find((e) => e.id === 'T0001->T0002:tree')!.path));
  });
}

test('a routed line gets its straight piece without a wider loop, which would take it past its way', () => {
  const layout = dragSample();
  const start = { x: 0, y: -50 };
  const routed = { ...layout.edges[0], path: { start, pieces: [straightTo(0, 0), curveTo({ x: 0, y: 40 }, { x: -500, y: 92 }, { x: -500, y: 132 })] } };
  const [drawn] = straightTips({ ...layout, edges: [routed] }).edges;
  assert.deepStrictEqual(drawn.path, { start, pieces: [straightTo(0, 0), curveTo({ x: 0, y: 40 }, { x: -500, y: 77 }, { x: -500, y: 117 }), straightTo(-500, 132)] });
});

test('a line that already comes straight into its card is not changed', () => {
  const layout = dragSample();
  const moved = applyCardOffsets(layout, new Map([['T0002', { dx: 20, dy: 300 }]]));
  const alone = { ...moved, edges: moved.edges.filter((e) => e.id === 'T0001->T0002:tree') };
  assert.equal(straightTips(alone), alone);
});

test('an arrow that turns once into the side of a card keeps a straight piece before its tip', () => {
  const layout = dragSample();
  /** Down, round the corner at the height of 100, and to the right. */
  const turnAt = (down: number, right: number): LinePath => ({ start: { x: 0, y: 0 }, pieces: [straightTo(0, down), { bends: [{ x: 0, y: 100 }], to: { x: right, y: 100 } }, straightTo(26, 100)] });
  const [drawn] = straightTips({ ...layout, edges: [{ ...layout.edges[0], path: turnAt(74, 26) }] }).edges;
  assert.deepStrictEqual(drawn.path, turnAt(89, 11));
});

test('a side arc keeps its end, though it is shorter than the tip', () => {
  const layout = layoutTicketGraph(['T0001', 'T0002', 'T0003'].map(node), [...trunk, edge('T0003', 'T0001', 'weak', 'forward')]);
  const arcs = { ...layout, edges: layout.edges.filter((e) => laneOf(e) !== undefined) };
  assert.equal(arcs.edges.length, 1);
  const [turn, end] = arcs.edges[0].path.pieces.slice(-2);
  assert.ok(turn.to.x - end.to.x < TIP - 3);
  assert.equal(straightTips(arcs), arcs);
});

test('the canvas takes in the loop of a link to a card dragged above its parent', () => {
  const layout = row(['T0002', 'T0003'], 'T0003', 'T0002');
  const moved = applyCardOffsets(layout, new Map([['T0002', { dx: 0, dy: -3000 }]]));
  const link = moved.edges.find((e) => e.id === 'T0001->T0002:tree')!;
  const [{ bends, to }] = link.path.pieces;
  const [y1, c1, c2, y2] = [link.path.start, ...bends, to].map(({ y }) => y);
  // A tenth of the way along, the curve is below every card.
  const low = 0.729 * y1 + 0.243 * c1 + 0.027 * c2 + 0.001 * y2;
  assert.ok(low > Math.max(...moved.nodes.map((n) => n.y + n.height)));
  assert.ok(moved.top + moved.height > low);
});

test('an arrow tells also about the links into its card that are not drawn because their path comes in by it', () => {
  const cases: { name: string; pairs: [string, string][]; expected: Record<string, string[]> }[] = [
    { name: 'a chain', pairs: [['T0141', 'T0144'], ['T0144', 'T0147'], ['T0141', 'T0147']], expected: { 'T0144->T0147:tree': ['T0141'] } },
    {
      name: 'two hidden ancestors, by number',
      pairs: [['T0003', 'T0004'], ['T0002', 'T0004'], ['T0001', 'T0004'], ['T0001', 'T0002'], ['T0002', 'T0003']],
      expected: { 'T0003->T0004:tree': ['T0001', 'T0002'] },
    },
    {
      name: 'a path by each of two last arrows, and one that comes by one of them alone',
      pairs: [['T0001', 'T0003'], ['T0001', 'T0004'], ['T0002', 'T0004'], ['T0003', 'T0005'], ['T0004', 'T0005'], ['T0001', 'T0005'], ['T0002', 'T0005']],
      expected: { 'T0003->T0005:tree': ['T0001'], 'T0004->T0005:tree': ['T0001', 'T0002'] },
    },
    { name: 'nothing hidden', pairs: [['T0001', 'T0002'], ['T0001', 'T0003']], expected: {} },
  ];
  for (const { name, pairs, expected } of cases) {
    const links = pairs.map(([from, to]) => edge(from, to));
    const ids = [...new Set(pairs.flat())].sort();
    assert.deepStrictEqual(Object.fromEntries(hiddenLinks(layoutTicketGraph(ids.map(node), links), links)), expected, name);
  }
});
