import assert from 'node:assert/strict';
import test from 'node:test';
import { keepUnchanged, parseDocuments, parseSnapshot } from './answers.ts';

const BOARD = {
  databasePath: 'state.db',
  generatedAt: '2026-12-29T12:00:00Z',
  tasks: [
    {
      id: 1, externalId: null, title: 'Task', description: null, claimedInSessionId: null, state: 'IN_REVIEW', createdAt: '2026-12-28T12:00:00Z', updatedAt: '2026-12-29T11:00:00+00:00',
      createdByClient: null, createdInSessionId: null, claimedByClient: null, lastMovedByClient: 'owner', lastMovedInSessionId: null,
      returns: [{ at: '2026-12-29T11:00:00Z', note: 'Fix the button\nMAIL/LEAD/IN/a.png' }],
    },
  ],
  tickets: [
    {
      ticketId: 'T0001', taskId: 1, role: 'CODER', name: 'name', state: 'DONE', outcome: 'done', ticketPath: 'MAIL/CODER/IN/T0001.md', createdAt: '2026-12-28T12:00:00Z', updatedAt: '2026-12-28T13:00:00Z',
      createdByClient: null, createdInSessionId: null, lastMovedByClient: null, lastMovedInSessionId: null, hasBlocked: false, hasOutOfScope: true,
    },
  ],
  ticketsByTask: { 1: ['T0001'] },
  links: [{ from: 'T0001', to: 'T0002', strength: 'strong', direction: 'back', sections: ['Inputs'], mutual: false }],
  taskLinks: [{ kind: 'BLOCKS', fromTaskId: 1, toTaskId: 2 }],
};
const [TASK] = BOARD.tasks;
const [TICKET] = BOARD.tickets;
const { title: _title, ...UNTITLED } = TASK;
const { links: _links, ...UNLINKED } = BOARD;
const { returns: _returns, ...UNRETURNED } = TASK;

test('a whole snapshot is taken as it is, fields unknown to the page are left out', () => {
  assert.deepStrictEqual(parseSnapshot(BOARD), BOARD);
  assert.deepStrictEqual(parseSnapshot({ ...BOARD, version: 2, tasks: [{ ...TASK, priority: 'HIGH' }] }), BOARD);
});

for (const [what, answer, message] of [
  ['an unknown state of a task', { ...BOARD, tasks: [TASK, { ...TASK, state: 'ARCHIVED' }] }, /^Error: board\.tasks\[1\]\.state is "ARCHIVED", /],
  ['an unknown state of a ticket', { ...BOARD, tickets: [{ ...TICKET, state: 'PAUSED' }] }, /^Error: board\.tickets\[0\]\.state is "PAUSED", /],
  ['a task without a field', { ...BOARD, tasks: [UNTITLED] }, /^Error: board\.tasks\[0\]\.title is missing\./],
  ['a snapshot without a list', UNLINKED, /^Error: board\.links is missing\./],
  ['a list of another kind', { ...BOARD, ticketsByTask: { 1: 'T0001' } }, /^Error: board\.ticketsByTask\.1 is "T0001", /],
  ['returns that are not a list', { ...BOARD, tasks: [{ ...TASK, returns: null }] }, /^Error: board\.tasks\[0\]\.returns is null, /],
  ['a return without a note', { ...BOARD, tasks: [{ ...TASK, returns: [{ at: '2026-12-29T11:00:00Z' }] }] }, /^Error: board\.tasks\[0\]\.returns\[0\]\.note is missing\./],
  ['a date that is not one', { ...BOARD, generatedAt: 'yesterday' }, /^Error: board\.generatedAt is "yesterday", /],
  ['no snapshot at all', null, /^Error: board is null, /],
] as const) {
  test(`${what} is refused, and the message names the place`, () => {
    assert.throws(() => parseSnapshot(answer), message);
  });
}

test('a task from a host that does not know of returns has none', () => {
  assert.deepStrictEqual(parseSnapshot({ ...BOARD, tasks: [UNRETURNED] }).tasks[0].returns, []);
});

test('the documents of a ticket are checked too', () => {
  const documents = {
    ticketId: 'T0001', role: 'CODER', name: 'name', state: 'DONE',
    hasTicket: true, ticketPath: 'MAIL/CODER/IN/T0001.md', ticketText: '# T0001', hasReport: false, reportPath: null, reportText: null,
  };
  assert.deepStrictEqual(parseDocuments(documents), documents);
  assert.throws(() => parseDocuments({ ...documents, ticketText: 5 }), /^Error: documents\.ticketText is 5, /);
});

test('a poll without changes brings a later moment and the same lists', () => {
  const before = parseSnapshot(BOARD);
  const later = '2026-12-29T12:00:05Z';
  const now = keepUnchanged(before, parseSnapshot({ ...BOARD, generatedAt: later }));
  assert.equal(now.generatedAt, later);
  for (const part of ['tasks', 'tickets', 'ticketsByTask', 'links', 'taskLinks'] as const) assert.equal(now[part], before[part], part);
});

test('a poll with a new return brings a new list of tasks', () => {
  const before = parseSnapshot(BOARD);
  const returns = [{ at: '2026-12-29T11:30:00Z', note: 'Again' }, ...TASK.returns];
  const now = keepUnchanged(before, parseSnapshot({ ...BOARD, tasks: [{ ...TASK, returns }] }));
  assert.deepStrictEqual(now.tasks[0].returns, returns);
});

test('a poll with a change brings a new list for what has changed and leaves the others', () => {
  const before = parseSnapshot(BOARD);
  const now = keepUnchanged(before, parseSnapshot({ ...BOARD, tickets: [{ ...TICKET, state: 'REJECTED' }] }));
  assert.equal(now.tickets[0].state, 'REJECTED');
  assert.equal(now.links, before.links);
  assert.equal(now.tasks, before.tasks);
});
