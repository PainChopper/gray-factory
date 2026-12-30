import assert from 'node:assert/strict';
import test from 'node:test';
import type { TicketLink } from '../model';
import { branchOf, highlightOf, litFoldersOf } from './highlight.ts';
import type { TicketLayoutResult } from './picture.ts';
import { layoutTicketGraph } from './ticketLayout.ts';
import { addWalk, callTicket, folderIdOf, NO_WALK, walkLinks } from './walk.ts';

function link(from: string, to: string, extra: Partial<TicketLink> = {}): TicketLink {
  return { from, to, strength: 'strong', direction: 'back', sections: ['RequiredReads'], mutual: false, ...extra };
}

/** T0001 over T0002 and T0005, T0003 under T0002; T0004 of another task is called from T0002. */
const OWN = ['T0001', 'T0002', 'T0003', 'T0005'];
const OWN_LINKS = [link('T0001', 'T0002'), link('T0002', 'T0003'), link('T0001', 'T0005')];
const own = layoutTicketGraph(OWN.map((id) => ({ id })), OWN_LINKS);
const links = [...OWN_LINKS, link('T0004', 'T0002')];
const walk = callTicket(NO_WALK, { own, links }, { id: 'T0004', taskId: 7, callerId: 'T0002' });
const drawn = addWalk(own, walk, walkLinks(OWN, walk.tickets, links));
const tickets = new Map([...OWN, 'T0004'].map((id) => [id, id]));
const FOLDER = folderIdOf(7);

const hover = (layout: TicketLayoutResult, focusId: string | null, cyclesOnly = false) => highlightOf(layout, { branch: null, focusId, cyclesOnly, tickets });
const sorted = (ids: ReadonlySet<string>) => [...ids].sort();
const same = (actual: readonly string[], expected: readonly string[]) => assert.equal(actual.join(), expected.join());
const ends = (layout: TicketLayoutResult, edgeIds: ReadonlySet<string>) =>
  layout.edges.filter((edge) => edgeIds.has(edge.id)).map((edge) => `${edge.from}>${edge.to}`).sort();

test('a ticket under the pointer lights its ancestors and descendants', () => {
  const lit = hover(drawn, 'T0002');

  assert.equal(lit.active, true);
  same(sorted(lit.nodes), ['T0001', 'T0002', 'T0003', 'T0004']);
  same(ends(drawn, lit.edges), ['T0001>T0002', 'T0002>T0003', 'T0004>T0002']);
});

test('a folder under the pointer dims nothing and no path goes through it', () => {
  assert.ok(drawn.edges.some((edge) => edge.kind === 'folder' && edge.from === FOLDER && edge.to === 'T0004'));

  assert.equal(hover(drawn, FOLDER).active, false);
  const lit = hover(drawn, 'T0004');
  assert.equal(lit.nodes.has(FOLDER), false);
  assert.ok(drawn.edges.every((edge) => edge.kind !== 'folder' || !lit.edges.has(edge.id)));
  // The folder itself is lit with its card.
  same([...litFoldersOf(walk.tickets, lit)], [FOLDER]);
  same([...litFoldersOf(walk.tickets, hover(drawn, 'T0005'))], []);
});

test('a framed branch takes the cards under the ticket and dims nothing', () => {
  const branch = branchOf(drawn, 'T0002')!;

  same(sorted(branch.nodes), ['T0002', 'T0003']);
  same(ends(drawn, branch.edges), ['T0002>T0003']);
  assert.equal(highlightOf(drawn, { branch, focusId: 'T0002', cyclesOnly: true, tickets }).active, false);
  assert.equal(branchOf(drawn, null), null);
});

test('the cycle filter lights the cycles while no ticket is under the pointer', () => {
  const cyclic = layoutTicketGraph(
    ['T0001', 'T0002', 'T0003'].map((id) => ({ id })),
    [link('T0001', 'T0002', { mutual: true }), link('T0002', 'T0001', { mutual: true }), link('T0001', 'T0003')],
  );

  const lit = hover(cyclic, null, true);
  assert.equal(lit.active, true);
  same(sorted(lit.nodes), ['T0001', 'T0002']);
  assert.ok(lit.edges.size > 0);
  assert.ok(cyclic.edges.every((edge) => !lit.edges.has(edge.id) || edge.kind === 'cycle'));
  assert.equal(hover(cyclic, null).active, false);
  same(sorted(hover(cyclic, 'T0003', true).nodes), ['T0001', 'T0002', 'T0003']);
  // Without cycles the filter leaves the tree as it is.
  assert.equal(hover(own, null, true).active, false);
});
