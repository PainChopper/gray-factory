import assert from 'node:assert/strict';
import test from 'node:test';
import type { BoardSnapshot, BoardTask, BoardTicket, TaskLink, TicketLink } from '../model.ts';
import { graphData } from './graphData.ts';
import { stubGraph } from './stubGraph.ts';

type Board = Pick<BoardSnapshot, 'tasks' | 'tickets' | 'links' | 'taskLinks'>;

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

/** `count` links from tickets of task `from` to a ticket of task `to`. */
function viaBoard(count: number, extra: Partial<Board> = {}): Board {
  const sources = Array.from({ length: count }, (_, i) => `T100${i}`);
  return {
    tasks: [task(1), task(2), task(3)],
    tickets: [...sources.map((id) => ticket(id, 1)), ticket('T2000', 2)],
    links: sources.map((id) => link(id, 'T2000')),
    taskLinks: [],
    ...extra,
  };
}

test('an edge through tickets is drawn from four links, a link between tasks at once; tasks with no edge are not drawn', () => {
  for (const [links, edges] of [[3, 0], [4, 1]] as const) {
    const shown = stubGraph(graphData(viaBoard(links)));
    assert.deepStrictEqual([shown.edges.length, shown.tasks.length], [edges, edges * 2]);
  }
  const shown = stubGraph(graphData(viaBoard(1, { taskLinks: [taskLink('RELATED', 2, 3)] })));
  assert.deepStrictEqual(shown.tasks.map(({ id }) => id), [2, 3]);
});
