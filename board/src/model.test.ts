import assert from 'node:assert/strict';
import test from 'node:test';
import { orderLaneTasks, reportBadgeTone, shortTicketNumber, taskBlockedCount } from './model.ts';
import type { BoardTask, TaskState } from './model.ts';

function laneTask(id: number, state: TaskState, updatedAt: string): BoardTask {
  return {
    id,
    externalId: null,
    title: `Task ${id}`,
    description: null,
    claimedInSessionId: null,
    state,
    createdAt: updatedAt,
    updatedAt,
    createdByClient: null,
    createdInSessionId: null,
    claimedByClient: null,
    lastMovedByClient: null,
    lastMovedInSessionId: null,
  };
}

const ids = (tasks: BoardTask[]) => tasks.map((task) => task.id);

test('every lane: larger number first regardless of update time, input untouched', () => {
  const input = [
    laneTask(1, 'DONE', '2026-12-12T10:00:00Z'),
    laneTask(3, 'DONE', '2026-12-10T10:00:00Z'),
    laneTask(2, 'DONE', '2026-12-11T10:00:00Z'),
    laneTask(4, 'DONE', '2026-12-09T10:00:00Z'),
  ];
  const before = ids(input);

  assert.deepStrictEqual(ids(orderLaneTasks(input)), [4, 3, 2, 1]);
  assert.deepStrictEqual(ids(input), before);
});

test('short ticket number drops the leading T0 only', () => {
  assert.deepStrictEqual(['T0421', 'T0042', 'T1421'].map(shortTicketNumber), ['421', '042', '1421']);
});

test('report marks are grey in a closed task and coloured otherwise', () => {
  const states: TaskState[] = ['NEW', 'IN_PROGRESS', 'PAUSED', 'BLOCKED', 'IN_REVIEW', 'DONE', 'CANCELLED'];
  assert.deepStrictEqual(states.map(reportBadgeTone), ['open', 'open', 'open', 'open', 'open', 'closed', 'closed']);
});

test('a task counts its tickets with BLOCKED while it is open', () => {
  const tickets = [{ hasBlocked: true }, { hasBlocked: false }, { hasBlocked: true }];
  assert.strictEqual(taskBlockedCount('IN_PROGRESS', tickets), 2);
  assert.strictEqual(taskBlockedCount('PAUSED', [{ hasBlocked: false }]), 0);
  assert.strictEqual(taskBlockedCount('DONE', tickets), 0);
  assert.strictEqual(taskBlockedCount('CANCELLED', tickets), 0);
});
