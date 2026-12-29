import assert from 'node:assert/strict';
import test from 'node:test';
import { followTicket, jumpBack, NO_TICKET, openAt, shownEntry, stepBack, switchTab, trailOf, type TicketNav } from './ticketNav.ts';

/** The numbers along the trail; the last one is shown. */
const trail = (nav: TicketNav) => trailOf(nav).map((entry) => entry.ticketId).join(' ');
/** T0001, then by links T0002 and T0003. */
const walked = followTicket(followTicket(openAt('T0001', 'ticket'), 'T0002', 'report'), 'T0003', 'ticket');

test('links lead from ticket to ticket, a step back returns to the one before', () => {
  assert.equal(trail(walked), 'T0001 T0002 T0003');
  assert.deepStrictEqual(shownEntry(walked), { ticketId: 'T0003', tab: 'ticket' });
  const back = stepBack(walked);
  assert.equal(trail(back), 'T0001 T0002');
  assert.deepStrictEqual(shownEntry(back), { ticketId: 'T0002', tab: 'report' });
});

test('there is no step back from the first ticket', () => {
  const first = openAt('T0001', 'ticket');
  assert.equal(stepBack(first), first);
  assert.equal(stepBack(NO_TICKET), NO_TICKET);
});

test('a link followed after a step back replaces what was gone back from', () => {
  const turned = followTicket(jumpBack(walked, 0), 'T0004', 'ticket');
  assert.equal(trail(turned), 'T0001 T0004');
  assert.equal(turned.stack.length, 2);
});

test('a jump goes to a ticket of the trail and to no other', () => {
  const first = jumpBack(walked, 0);
  assert.equal(trail(first), 'T0001');
  for (const index of [-1, 1, 3]) assert.equal(jumpBack(first, index), first);
});

test('a ticket keeps the tab it was left at', () => {
  const back = stepBack(followTicket(switchTab(openAt('T0001', 'ticket'), 'report'), 'T0002', 'ticket'));
  assert.deepStrictEqual(shownEntry(back), { ticketId: 'T0001', tab: 'report' });
});

test('a switched tab leaves the other tickets of the history alone', () => {
  assert.deepStrictEqual(switchTab(walked, 'report').stack.map((entry) => entry.tab), ['ticket', 'report', 'report']);
  assert.deepStrictEqual(switchTab(stepBack(walked), 'ticket').stack.map((entry) => entry.tab), ['ticket', 'ticket', 'ticket']);
});

test('a closed window shows nothing, and a link opens one', () => {
  assert.equal(shownEntry(NO_TICKET), null);
  assert.deepStrictEqual(followTicket(NO_TICKET, 'T0001', 'report'), openAt('T0001', 'report'));
});
