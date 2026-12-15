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

for (const state of ['DONE', 'CANCELLED'] as const) {
  test(`${state}: newest update first, equal times by larger number first, input untouched`, () => {
    const input = [
      laneTask(1, state, '2026-12-10T10:00:00Z'),
      laneTask(2, state, '2026-12-12T10:00:00Z'),
      laneTask(3, state, '2026-12-11T10:00:00Z'),
      laneTask(4, state, '2026-12-11T10:00:00Z'),
    ];
    const before = ids(input);

    assert.deepStrictEqual(ids(orderLaneTasks(state, input)), [2, 4, 3, 1]);
    assert.deepStrictEqual(ids(input), before);
  });
}

test('other lanes keep the incoming order', () => {
  for (const state of ['NEW', 'IN_PROGRESS', 'PAUSED', 'BLOCKED', 'IN_REVIEW'] as const) {
    const input = [laneTask(1, state, '2026-12-10T10:00:00Z'), laneTask(2, state, '2026-12-12T10:00:00Z'), laneTask(3, state, '2026-12-11T10:00:00Z')];
    assert.deepStrictEqual(ids(orderLaneTasks(state, input)), [1, 2, 3]);
  }
});
