import assert from 'node:assert/strict';
import test from 'node:test';
import { orderLaneTasks } from './model.ts';
import type { BoardTask, TaskState } from './model.ts';

function laneTask(id: number, state: TaskState, updatedAt: string): BoardTask {
  return {
    id,
    externalId: null,
    title: `Task ${id}`,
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
