import assert from 'node:assert/strict';
import test from 'node:test';
import type { BoardTask, BoardTicket, TaskLink, TicketLink } from '../model.ts';
import { graphData } from './graphData.ts';

const task = (id: number): BoardTask => ({
  id, externalId: null, title: `task ${id}`, description: null, claimedInSessionId: null, state: 'NEW',
  createdAt: '', updatedAt: '', createdByClient: null, createdInSessionId: null, claimedByClient: null,
  lastMovedByClient: null, lastMovedInSessionId: null, returns: [],
});

const ticket = (ticketId: string, taskId: number): BoardTicket => ({
  ticketId, taskId, role: 'CODER', name: `name of ${ticketId}`, state: 'DONE', outcome: null, ticketPath: null,
  createdAt: '', updatedAt: '', createdByClient: null, createdInSessionId: null, lastMovedByClient: null,
  lastMovedInSessionId: null, hasBlocked: false, hasOutOfScope: false,
});

const link = (from: string, to: string): TicketLink => ({ from, to, strength: 'strong', direction: 'back', sections: [], mutual: false });

const taskLink = (kind: TaskLink['kind'], fromTaskId: number, toTaskId: number): TaskLink => ({ kind, fromTaskId, toTaskId });

test('tasks, tickets and links keep the order of the board', () => {
  const data = graphData({
    tasks: [task(2), task(1)],
    tickets: [ticket('T0002', 2), ticket('T0001', 1)],
    links: [link('T0001', 'T0002')],
    taskLinks: [],
  });
  assert.deepStrictEqual(data.tasks, [{ id: 2, title: 'task 2', state: 'NEW' }, { id: 1, title: 'task 1', state: 'NEW' }]);
  assert.deepStrictEqual(data.tickets[0], { id: 'T0002', taskId: 2, role: 'CODER', title: 'name of T0002', state: 'DONE' });
  assert.deepStrictEqual(data.ticketEdges, [{ from: 'T0001', to: 'T0002' }]);
  assert.deepStrictEqual(data.taskEdges, [{ kind: 'via', from: 1, to: 2, weight: 1 }]);
});

test('a pair of tasks has one edge: a link between them, or else the links of their tickets, counted both ways', () => {
  const data = graphData({
    tasks: [task(1), task(2), task(3)],
    tickets: [ticket('T0001', 1), ticket('T0002', 2), ticket('T0003', 2), ticket('T0004', 3)],
    links: [link('T0001', 'T0002'), link('T0003', 'T0001'), link('T0002', 'T0003'), link('T0004', 'T0001')],
    taskLinks: [taskLink('BLOCKS', 2, 1), taskLink('RELATED', 2, 3)],
  });
  assert.deepStrictEqual(data.taskEdges, [
    { kind: 'blocks', from: 2, to: 1, weight: 2 },
    { kind: 'related', from: 2, to: 3, weight: 0 },
    { kind: 'via', from: 3, to: 1, weight: 1 },
  ]);
});

test('a ticket whose task is not on the board is left out with its links, and so is a link to a missing task', () => {
  const data = graphData({
    tasks: [task(1)],
    tickets: [ticket('T0001', 1), ticket('T0002', 9)],
    links: [link('T0001', 'T0002'), link('T0002', 'T0001'), link('T0001', 'T0404')],
    taskLinks: [taskLink('BLOCKS', 1, 9)],
  });
  assert.deepStrictEqual(data.tickets.map(({ id }) => id), ['T0001']);
  assert.deepStrictEqual([data.taskEdges, data.ticketEdges], [[], []]);
});
