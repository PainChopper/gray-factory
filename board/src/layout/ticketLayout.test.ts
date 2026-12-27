import assert from 'node:assert/strict';
import test from 'node:test';
import type { TicketLink } from '../model';
import {
  applyCardOffsets,
  computeLayoutStructuralKey,
  layoutTicketGraph,
  startCardDrag,
  type CardOffsets,
  type LayoutPositionedNode,
  type LayoutTicketEdgeInput,
  type LayoutTicketNodeInput,
} from './ticketLayout.ts';

function node(id: string, state: LayoutTicketNodeInput['state'] = 'DONE'): LayoutTicketNodeInput {
  return { id, state };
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
    node('T0200', 'DONE'),
    node('T0201', 'DONE'),
    node('T0202', 'DONE'),
    node('T0203', 'DONE'),
    node('T0204', 'DONE'),
    node('T0205', 'DONE'),
    node('T0206', 'IN_PROGRESS'),
    node('T0207', 'NEW'),
    node('T0208', 'NEW'),
    node('T0209', 'NEW'),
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

  assert.strictEqual(result.stats.wrappedFanCount, 1);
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

test('20-ticket linear chain assigns 20 strictly descending ranks and consistent vertical geometry', () => {
  const nodes: LayoutTicketNodeInput[] = Array.from({ length: 20 }, (_, i) =>
    node(`T${String(301 + i).padStart(4, '0')}`, i < 18 ? 'DONE' : i === 18 ? 'IN_PROGRESS' : 'NEW'),
  );
  const edges: LayoutTicketEdgeInput[] = Array.from({ length: 19 }, (_, i) =>
    edge(`T${String(301 + i).padStart(4, '0')}`, `T${String(302 + i).padStart(4, '0')}`),
  );

  const result = layoutTicketGraph(nodes, edges);
  const map = byIdMap(result.nodes);

  assert.strictEqual(result.nodes.length, 20);
  assert.strictEqual(result.edges.length, 19);
  assert.strictEqual(result.stats.directEdgeCount, 19);
  assert.strictEqual(result.stats.cycleEdgeCount, 0);
  assert.strictEqual(result.stats.transitiveEdgeCount, 0);
  assert.strictEqual(result.height, 20 * 132 + 19 * 54 + 24 * 2);

  const baseX = map.get('T0301')!.x;
  for (let i = 0; i < 20; i++) {
    const cur = map.get(`T${String(301 + i).padStart(4, '0')}`)!;
    assert.strictEqual(cur.rank, i);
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
  assert.strictEqual(result.stats.wrappedFanCount, 0);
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

test('transitive reduction hides redundant shortcut by default and reveals it with showTransitive', () => {
  const nodes = [node('T0001'), node('T0002'), node('T0003')];
  const edges = [edge('T0001', 'T0002'), edge('T0002', 'T0003'), edge('T0001', 'T0003', 'weak')];

  const hidden = layoutTicketGraph(nodes, edges, { showTransitive: false });
  assert.strictEqual(hidden.stats.transitiveEdgeCount, 1);
  assert.strictEqual(hidden.stats.directEdgeCount, 2);
  assert.strictEqual(hidden.edges.length, 2);
  assert.ok(!hidden.edges.some((e) => e.from === 'T0001' && e.to === 'T0003'));


  const shown = layoutTicketGraph(nodes, edges, { showTransitive: true });
  assert.strictEqual(shown.edges.length, 3);
  const shortcut = shown.edges.find((e) => e.from === 'T0001' && e.to === 'T0003');
  assert.ok(shortcut);
  assert.strictEqual(shortcut.kind, 'transitive');
});

test('a forward mention is a calm forward arc without breaking rank order', () => {
  const nodes = [node('T0001'), node('T0002', 'REJECTED'), node('T0003', 'IN_PROGRESS')];
  const edges = [
    edge('T0001', 'T0002'),
    edge('T0002', 'T0003'),
    edge('T0003', 'T0002', 'weak', 'forward', ['Inputs']),
  ];

  const result = layoutTicketGraph(nodes, edges);
  const map = byIdMap(result.nodes);

  assert.strictEqual(result.stats.cycleEdgeCount, 0);
  assert.deepStrictEqual(result.stats.cycleNodeIds, []);
  assert.strictEqual(map.get('T0003')!.hasCycle, false);
  assert.ok(map.get('T0001')!.rank < map.get('T0002')!.rank);
  assert.ok(map.get('T0002')!.rank < map.get('T0003')!.rank);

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

  assert.strictEqual(result.stats.cycleEdgeCount, 1);
  assert.deepStrictEqual(result.stats.cycleNodeIds, ['T0001', 'T0002']);
  assert.ok(result.nodes.every((n) => n.hasCycle));
  assert.strictEqual(result.edges.filter((e) => e.kind === 'cycle').length, 1);
});

test('a forward arc has no label and keeps no room for one', () => {
  const nodes = ['T0001', 'T0002', 'T0003', 'T0004'].map((id) => node(id));
  const chain = [edge('T0001', 'T0002'), edge('T0002', 'T0003'), edge('T0003', 'T0004')];
  const arcs = [edge('T0003', 'T0001', 'weak', 'forward'), edge('T0004', 'T0002', 'weak', 'forward')];

  const result = layoutTicketGraph(nodes, [...chain, ...arcs]);
  const [inner, outer] = result.edges.filter((e) => e.kind === 'forward').map((e) => e.laneX!).sort((a, b) => a - b);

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
  const labels = result.edges.filter((e) => e.kind === 'cycle').map((e) => ({ laneX: e.laneX!, ...e.labelPos! }));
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
  for (const arc of result.edges.filter((e) => e.laneX !== undefined)) {
    const u = map.get(arc.from)!;
    const v = map.get(arc.to)!;
    const top = Math.min(u.y, v.y) + u.height * 0.35;
    const bottom = Math.max(u.y, v.y) + u.height * 0.45;
    const label = arc.labelPos;
    for (const c of result.nodes) {
      const lineHits = c.x <= arc.laneX! && arc.laneX! <= c.x + c.width && c.y < bottom && c.y + c.height > top;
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
    const arc = result.edges.find((e) => e.laneX !== undefined)!;

    // The two cards of an arc may differ by a fraction of a pixel after relaxation.
    assert.ok(Math.abs(arc.laneX! - (beside.x + beside.width + 22)) < 1, `lane at ${arc.laneX}, card ends at ${beside.x + beside.width}`);
    assert.ok(result.nodes.some((n) => n.x > arc.laneX!), 'the scenario needs a card further right');
    assertArcsClearOfCards(result);
  });
}

test('manual collapsing hides self-contained DONE subtrees while forbidding breaking active or shared paths', () => {
  const closedNodes = [node('T0101', 'DONE'), node('T0102', 'DONE'), node('T0103', 'DONE'), node('T0104', 'DONE')];
  const closedEdges = [edge('T0101', 'T0102'), edge('T0102', 'T0103'), edge('T0102', 'T0104')];

  const expanded = layoutTicketGraph(closedNodes, closedEdges);
  const expRoot = byIdMap(expanded.nodes).get('T0101')!;
  assert.strictEqual(expRoot.collapsibleDoneCount, 3);
  assert.strictEqual(expRoot.collapsedCount, 0);

  const collapsed = layoutTicketGraph(closedNodes, closedEdges, {
    collapsedBranchRoots: new Set(['T0101']),
  });
  assert.deepStrictEqual(
    collapsed.nodes.map((n) => n.id),
    ['T0101'],
  );
  assert.strictEqual(collapsed.nodes[0].collapsedCount, 3);
  assert.strictEqual(collapsed.edges.length, 0);

  // Active non-DONE descendant inside subtree cannot be collapsed.
  const activeDescNodes = [node('T0101', 'DONE'), node('T0102', 'DONE'), node('T0103', 'IN_PROGRESS')];
  const activeDescEdges = [edge('T0101', 'T0102'), edge('T0102', 'T0103')];
  const activeBlocked = layoutTicketGraph(activeDescNodes, activeDescEdges, {
    collapsedBranchRoots: new Set(['T0101']),
  });
  assert.strictEqual(activeBlocked.nodes.length, 3);
  assert.strictEqual(byIdMap(activeBlocked.nodes).get('T0101')!.collapsibleDoneCount, 0);
  assert.strictEqual(byIdMap(activeBlocked.nodes).get('T0101')!.collapsedCount, 0);

  // DONE child shared with an external active parent cannot be collapsed under T0101.
  const sharedChildNodes = [
    node('T0100', 'IN_PROGRESS'),
    node('T0101', 'DONE'),
    node('T0102', 'DONE'),
    node('T0103', 'DONE'),
  ];
  const sharedChildEdges = [edge('T0100', 'T0102'), edge('T0101', 'T0102'), edge('T0102', 'T0103')];
  const sharedBlocked = layoutTicketGraph(sharedChildNodes, sharedChildEdges, {
    collapsedBranchRoots: new Set(['T0101']),
  });
  assert.strictEqual(sharedBlocked.nodes.length, 4);
  assert.strictEqual(byIdMap(sharedBlocked.nodes).get('T0101')!.collapsibleDoneCount, 0);

  // DONE subtree with outgoing edge to an external active ticket with a second parent cannot be collapsed either.
  const escapeNodes = [
    node('T0100', 'DONE'),
    node('T0101', 'DONE'),
    node('T0102', 'DONE'),
    node('T0104', 'IN_PROGRESS'),
  ];
  const escapeEdges = [edge('T0101', 'T0102'), edge('T0102', 'T0104'), edge('T0100', 'T0104')];
  const escapeBlocked = layoutTicketGraph(escapeNodes, escapeEdges, {
    collapsedBranchRoots: new Set(['T0101']),
  });
  assert.strictEqual(escapeBlocked.nodes.length, 4);
  assert.strictEqual(byIdMap(escapeBlocked.nodes).get('T0101')!.collapsibleDoneCount, 0);
});

test('empty task returns empty layout with positive dimensions and zeroed stats', () => {
  const result = layoutTicketGraph([], []);

  assert.deepStrictEqual(result.nodes, []);
  assert.deepStrictEqual(result.edges, []);
  assert.ok(result.width > 0);
  assert.ok(result.height > 0);
  assert.deepStrictEqual(result.stats, {
    directEdgeCount: 0,
    cycleEdgeCount: 0,
    transitiveEdgeCount: 0,
    cycleNodeIds: [],
    wrappedFanCount: 0,
  });
});

test('computeLayoutStructuralKey is invariant across non-DONE state transitions and changes on DONE/collapse', () => {
  const baseNodes = [node('T0001', 'DONE'), node('T0002', 'NEW')];
  const inProgressNodes = [node('T0001', 'DONE'), node('T0002', 'IN_PROGRESS')];
  const doneNodes = [node('T0001', 'DONE'), node('T0002', 'DONE')];
  const edges = [edge('T0001', 'T0002')];

  const kNew = computeLayoutStructuralKey(baseNodes, edges);
  const kInProgress = computeLayoutStructuralKey(inProgressNodes, edges);
  const kDone = computeLayoutStructuralKey(doneNodes, edges);
  const kCollapsed = computeLayoutStructuralKey(doneNodes, edges, { collapsedBranchRoots: new Set(['T0001']) });

  assert.strictEqual(kNew, kInProgress);
  assert.notStrictEqual(kInProgress, kDone);
  assert.notStrictEqual(kDone, kCollapsed);
});

/** A tree of three, a second branch and a forward arc from T0002 to T0004. */
function dragSample() {
  return layoutTicketGraph(
    ['T0001', 'T0002', 'T0003', 'T0004'].map((id) => node(id)),
    [edge('T0001', 'T0002'), edge('T0002', 'T0003'), edge('T0001', 'T0004'), edge('T0002', 'T0004', 'weak', 'forward')],
  );
}

/** The first and the last point of a path. */
function pathEnds(path: string): number[] {
  const numbers = path.match(/-?\d+(\.\d+)?/g)!.map(Number);
  return [...numbers.slice(0, 2), ...numbers.slice(-2)];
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
  assert.equal(path('T0001->T0004:tree'), layout.edges.find((e) => e.id === 'T0001->T0004:tree')!.path);
  const arc = moved.edges.find((e) => e.kind === 'forward')!;
  const other = byIdMap(moved.nodes).get('T0004')!;
  assert.ok(arc.laneX! > card.x + card.width && arc.laneX! > other.x + other.width);
  assert.ok(moved.width > card.x + card.width && moved.height > card.y + card.height);
});

test('a branch drag keeps the places of the branch relative to each other and stops at the canvas edge', () => {
  const layout = dragSample();
  const drag = startCardDrag(layout, new Map(), 'T0002', true);
  const offsets: CardOffsets = drag(-10_000, -10_000);
  assert.deepStrictEqual([...offsets.keys()].sort(), ['T0002', 'T0003']);
  const before = byIdMap(layout.nodes);
  const moved = applyCardOffsets(layout, offsets);
  const after = byIdMap(moved.nodes);
  for (const axis of ['x', 'y'] as const) {
    assert.equal(after.get('T0003')![axis] - after.get('T0002')![axis], before.get('T0003')![axis] - before.get('T0002')![axis]);
    assert.equal(Math.min(after.get('T0002')![axis], after.get('T0003')![axis]), 0);
  }
  const link = (l: typeof layout) => l.edges.find((e) => e.id === 'T0002->T0003:tree')!.path;
  assert.equal(pathEnds(link(moved))[0], pathEnds(link(layout))[0] + offsets.get('T0002')!.dx);
});
