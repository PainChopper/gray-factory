import assert from 'node:assert/strict';
import test from 'node:test';
import { regrowTree } from './regrow.ts';
import { applyCardOffsets, dragCards, layoutTicketGraph, type CardOffsets, type LayoutPositionedNode, type LayoutTicketEdgeInput, type TicketLayoutResult } from './ticketLayout.ts';

const link = (from: string, to: string): LayoutTicketEdgeInput => ({ from, to, strength: 'strong', direction: 'back', sections: ['RequiredReads'], mutual: false });
const treeOf = (ids: string[], links: LayoutTicketEdgeInput[]) => layoutTicketGraph(ids.map((id) => ({ id })), links);

/** T0010 over a row of three; the ticket that comes later is the first of the row, so all the rest of the row gets other places. */
const IDS = ['T0010', 'T0021', 'T0022', 'T0023'];
const LINKS = IDS.slice(1).map((id) => link('T0010', id));
const before = treeOf(IDS, LINKS);
const after = treeOf([...IDS, 'T0011'], [...LINKS, link('T0010', 'T0011')]);
const NO_OFFSETS: CardOffsets = new Map();
const none = () => false;

const shown = ({ layout, offsets }: { layout: TicketLayoutResult; offsets: CardOffsets }) => applyCardOffsets(layout, offsets).nodes;
const placeOf = (nodes: readonly LayoutPositionedNode[], id: string) => {
  const { x, y } = nodes.find((n) => n.id === id)!;
  return [Math.round(x), Math.round(y)];
};

function assertClear(nodes: readonly LayoutPositionedNode[], id: string): void {
  const a = nodes.find((n) => n.id === id)!;
  for (const b of nodes) if (b !== a) assert.ok(a.x + a.width < b.x || b.x + b.width < a.x || a.y + a.height < b.y || b.y + b.height < a.y, `${a.id} lies on ${b.id}`);
}

test('a new ticket does not carry the tree away: most of the cards stay, those in sight before the others', () => {
  assert.ok(placeOf(after.nodes, 'T0021')[0] > placeOf(before.nodes, 'T0021')[0]);
  const tree = { layout: before, offsets: NO_OFFSETS };
  const most = shown(regrowTree(tree, after, [], none));
  for (const id of IDS.slice(1)) assert.deepStrictEqual(placeOf(most, id), placeOf(before.nodes, id));
  const seen = shown(regrowTree(tree, after, [], none, (n) => n.id === 'T0010'));
  assert.deepStrictEqual(placeOf(seen, 'T0010'), placeOf(before.nodes, 'T0010'));
});

test('what the owner has laid stays, the new ticket comes beside its dragged parent, and nothing with a new place lies on a laid card', () => {
  const [top, last] = ['T0010', 'T0023'].map((id) => before.nodes.find((n) => n.id === id)!);
  const cases: [CardOffsets, string][] = [
    // The parent is laid over the row, right where the new ticket would stand.
    [new Map([['T0010', { dx: -240, dy: 190 }]]), 'T0011'],
    [new Map([['T0010', { dx: 40, dy: 300 }], ['T0023', { dx: -500, dy: 0 }]]), 'T0011'],
    // A card is laid on the way of the parent to its new middle.
    [new Map([['T0023', { dx: top.x - 230 - last.x, dy: top.y - last.y }]]), 'T0010'],
  ];
  for (const [offsets, moved] of cases) {
    const next = shown(regrowTree({ layout: before, offsets }, after, [], none));
    const old = applyCardOffsets(before, offsets).nodes;
    for (const id of offsets.keys()) assert.deepStrictEqual(placeOf(next, id), placeOf(old, id));
    assertClear(next, moved);
  }
});

test('a card the owner has laid another one over does not jump out from under it at a poll', () => {
  const [top, last] = ['T0010', 'T0023'].map((id) => before.nodes.find((n) => n.id === id)!);
  const keptAt = (dx: number) => {
    const offsets = new Map([['T0023', { dx: top.x + dx - last.x, dy: top.y + 20 - last.y }]]);
    return [...regrowTree({ layout: before, offsets }, after, [], none).offsets.keys()];
  };
  assert.deepStrictEqual(keptAt(60), ['T0023']);
  // It lay under the edge and would vanish under the card now.
  assert.deepStrictEqual(keptAt(-200), ['T0023', 'T0010']);
});

test('a card that cannot have its place goes below its parents, also a dragged one', () => {
  // The parent is dragged beside its child, and the last ticket of the list brings the child onto it.
  const cases: { ids: string; links: string; parent: string; child: string }[] = [
    { ids: 'T0301 T0302 T0303 T0304 T0305 T0306 T0307', links: '01>03 02>03 01>04 03>04 01>06 02>06 03>06 05>06', parent: 'T0303', child: 'T0304' },
    // Right below the parent stands another card.
    { ids: 'T0311 T0312 T0313 T0314 T0315 T0316 T0317 T0318 T0319', links: '11>12 11>13 11>14 12>14 13>14 11>15 12>15 13>15 14>15 13>16 14>16 13>17 13>18 16>18 12>19 17>19', parent: 'T0311', child: 'T0313' },
  ];
  for (const { ids, links, parent, child } of cases) {
    const all = ids.split(' ');
    const ties = links.split(' ').map((pair) => pair.split('>').map((n) => `T03${n}`)).map(([from, to]) => link(from, to));
    const [layout, next] = [treeOf(all.slice(0, -1), ties), treeOf(all, ties)];
    const [from, to] = [parent, child].map((id) => layout.nodes.find((n) => n.id === id)!);
    const grown = regrowTree({ layout, offsets: new Map([[parent, { dx: to.x + 230 - from.x, dy: to.y + 10 - from.y }]]) }, next, [], none);
    const nodes = shown(grown);
    const displaced = [...grown.offsets.keys()].filter((id) => id !== parent);
    assert.ok(displaced.length > 0);
    for (const id of displaced) {
      assertClear(nodes, id);
      for (const edge of ties.filter((e) => e.to === id && next.edges.some((o) => o.from === e.from && o.to === id))) {
        assert.ok(placeOf(nodes, id)[1] > placeOf(nodes, edge.from)[1], `${id} is above ${edge.from}`);
      }
    }
  }
});

test('a new ticket of a dragged branch keeps clear of the called cards that stay', () => {
  const offsets = new Map(IDS.map((id) => [id, { dx: 700, dy: 60 }]));
  const free = shown(regrowTree({ layout: before, offsets }, after, [], none)).find((n) => n.id === 'T0011')!;
  const called = { ...free, id: 'T0900', x: free.x + 20 };
  const next = shown(regrowTree({ layout: before, offsets }, after, [called], none));
  assertClear([...next, called], 'T0011');
});

test('a drag goes on over a poll: the card comes to where the pointer has it, and what the poll has brought stays', () => {
  const start = placeOf(before.nodes, 'T0022');
  const first = dragCards(before.nodes, NO_OFFSETS, new Set(['T0022']), 'T0022', { x: start[0] + 60, y: start[1] + 30 });
  const grown = regrowTree({ layout: before, offsets: first }, after, [], none);
  assert.deepStrictEqual(placeOf(shown(grown), 'T0022'), [start[0] + 60, start[1] + 30]);
  const added = new Map(grown.offsets).set('T0011', { dx: -500, dy: 0 });
  const offsets = dragCards(shown({ ...grown, offsets: added }), added, new Set(['T0022']), 'T0022', { x: start[0] + 61, y: start[1] + 30 });
  assert.deepStrictEqual(placeOf(shown({ ...grown, offsets }), 'T0022'), [start[0] + 61, start[1] + 30]);
  assert.deepStrictEqual(offsets.get('T0011'), { dx: -500, dy: 0 });
});
