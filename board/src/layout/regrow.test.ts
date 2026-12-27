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
  const offsets = new Map([['T0023', { dx: top.x - 200 - last.x, dy: top.y + 20 - last.y }]]);
  const next = regrowTree({ layout: before, offsets }, after, [], none);
  assert.deepStrictEqual([...next.offsets.keys()], ['T0023']);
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
