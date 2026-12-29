import assert from 'node:assert/strict';
import test from 'node:test';
import { addressOf, findOnBoard, isBareHash, parseAddress, taskAddress, ticketAddress } from './boardAddress.ts';

test('every address of the board is read and written back the same', () => {
  assert.deepStrictEqual(parseAddress('#64'), { kind: 'task', taskId: 64 });
  assert.strictEqual(taskAddress(64), '#64');
  for (const [hash, tab] of [['#T0242', null], ['#T0242/ticket', 'ticket'], ['#T0242/report', 'report']] as const) {
    assert.deepStrictEqual(parseAddress(hash), { kind: 'ticket', ticketId: 'T0242', tab });
    assert.strictEqual(ticketAddress('T0242', tab), hash);
  }
});

test('a ticket may be typed carelessly; a number without the letter is always a task', () => {
  for (const hash of ['#t0242', '#T242', '#t242']) assert.deepStrictEqual(parseAddress(hash), { kind: 'ticket', ticketId: 'T0242', tab: null });
  assert.deepStrictEqual(parseAddress('#t242/Report'), { kind: 'ticket', ticketId: 'T0242', tab: 'report' });
  assert.deepStrictEqual(parseAddress('#242'), { kind: 'task', taskId: 242 });
});

test('anything else after the hash is not an address of the board', () => {
  for (const hash of ['', '#', '#T', '#T0242/', '#T0242/reports', '#T02420', '#40/report', '#-1', '#fn-1', '#user-content-fn-1', '#%zz']) {
    assert.strictEqual(parseAddress(hash), null, hash);
  }
});

test('a bare `#` is told from another text and from no fragment at all', () => {
  assert.strictEqual(isBareHash('http://127.0.0.1:5186/#'), true);
  for (const url of ['http://127.0.0.1:5186/', 'http://127.0.0.1:5186/#fn-1', 'http://127.0.0.1:5186/#T0242']) assert.strictEqual(isBareHash(url), false);
});

test('an address is found on the board with the task of the ticket', () => {
  const tasks = new Map([[40, 'a task']]);
  const tickets = new Map([['T0242', { taskId: 40 }], ['T0001', { taskId: 99 }]]);
  const find = (hash: string) => findOnBoard(parseAddress(hash)!, tasks, tickets);
  assert.deepStrictEqual(find('#40'), { taskId: 40, ticket: null });
  assert.deepStrictEqual(find('#T0242'), { taskId: 40, ticket: { ticketId: 'T0242', tab: null } });
  assert.deepStrictEqual(find('#T0242/report'), { taskId: 40, ticket: { ticketId: 'T0242', tab: 'report' } });
  assert.strictEqual(find('#41'), null);
  assert.strictEqual(find('#T0999'), null);
  // Its task is not on the board: there is no tree to show it in, so the window opens.
  assert.deepStrictEqual(find('#T0001'), { taskId: null, ticket: { ticketId: 'T0001', tab: 'ticket' } });
});

test('the address names the open window, or else the ticket shown in the tree, or else the task', () => {
  const inWindow = { ticketId: 'T0245', tab: 'report' } as const;
  assert.strictEqual(addressOf(40, 'T0242', inWindow), '#T0245/report');
  assert.strictEqual(addressOf(40, 'T0242', null), '#T0242');
  assert.strictEqual(addressOf(40, null, null), '#40');
  assert.strictEqual(addressOf(null, null, null), '');
});
