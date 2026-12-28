import assert from 'node:assert/strict';
import test from 'node:test';
import type { TaskState } from '../model';
import { computeLaneGridTemplate, toggleLaneExpand, type ExpandedLane, type LaneExpandMode, type LaneWidthInput } from './laneWidth.ts';

const ALL_TASK_STATES: readonly TaskState[] = ['NEW', 'IN_PROGRESS', 'PAUSED', 'BLOCKED', 'IN_REVIEW', 'DONE', 'CANCELLED'];

function makeLanes(counts: Partial<Record<TaskState, number>>): LaneWidthInput[] {
  return ALL_TASK_STATES.map((state) => ({ state, count: counts[state] ?? 0 }));
}

function sumWeights(weights: readonly number[]): number {
  return weights.reduce((total, weight) => total + weight, 0);
}

test('toggleLaneExpand switches between 50%, 80%, other lanes, and restores null on repeat click', () => {
  let state: ExpandedLane = null;

  state = toggleLaneExpand(state, 'DONE', '50');
  assert.deepStrictEqual(state, { state: 'DONE', mode: '50' });

  state = toggleLaneExpand(state, 'DONE', '80');
  assert.deepStrictEqual(state, { state: 'DONE', mode: '80' });

  state = toggleLaneExpand(state, 'DONE', '80');
  assert.strictEqual(state, null);

  state = toggleLaneExpand(state, 'IN_PROGRESS', '50');
  assert.deepStrictEqual(state, { state: 'IN_PROGRESS', mode: '50' });

  state = toggleLaneExpand(state, 'BLOCKED', '80');
  assert.deepStrictEqual(state, { state: 'BLOCKED', mode: '80' });

  state = toggleLaneExpand(state, 'BLOCKED', '80');
  assert.strictEqual(state, null);
});

test('computeLaneGridTemplate returns 7 equal columns in normal mode', () => {
  const layout = computeLaneGridTemplate(makeLanes({ IN_PROGRESS: 2, DONE: 68 }), null);

  assert.strictEqual(layout.gridTemplateColumns, 'repeat(7, minmax(190px, 1fr))');
  assert.strictEqual(layout.lanes.length, 7);
  assert.ok(Math.abs(sumWeights(layout.lanes.map((lane) => lane.weight)) - 100) < 1e-9);
  for (const entry of layout.lanes) {
    assert.strictEqual(entry.isExpanded, false);
    assert.strictEqual(entry.compressed, false);
    assert.strictEqual(entry.track, 'minmax(190px, 1fr)');
  }
});

for (const mode of ['50', '80'] as const satisfies readonly LaneExpandMode[]) {
  test(`mode ${mode}% expands target lane, compresses 5 empty lanes, and keeps non-empty lane readable`, () => {
    const lanes = makeLanes({ IN_PROGRESS: 2, DONE: 68 });
    const layout = computeLaneGridTemplate(lanes, { state: 'DONE', mode });
    const expectedShare = mode === '80' ? 80 : 50;

    assert.ok(Math.abs(sumWeights(layout.lanes.map((lane) => lane.weight)) - 100) < 1e-9);

    const done = layout.byState.DONE!;
    assert.strictEqual(done.isExpanded, true);
    assert.strictEqual(done.compressed, false);
    assert.strictEqual(done.weight, expectedShare);
    assert.match(done.track, new RegExp(`^minmax\\(\\d+px, ${expectedShare}fr\\)$`));

    const inProgress = layout.byState.IN_PROGRESS!;
    assert.strictEqual(inProgress.isExpanded, false);
    assert.strictEqual(inProgress.compressed, false);

    for (const emptyState of ['NEW', 'PAUSED', 'BLOCKED', 'IN_REVIEW', 'CANCELLED'] as const) {
      const empty = layout.byState[emptyState]!;
      assert.strictEqual(empty.isExpanded, false);
      assert.strictEqual(empty.compressed, true);
      assert.match(empty.track, /^minmax\(48px, /);
      assert.ok(inProgress.weight > empty.weight * 5, `non-empty weight (${inProgress.weight}) must far exceed empty (${empty.weight})`);
    }

    assert.strictEqual(
      layout.gridTemplateColumns,
      layout.lanes.map((lane) => lane.track).join(' '),
    );
  });
}

test('expanding an empty lane keeps it expanded and not compressed while other empty lanes compress', () => {
  const layout = computeLaneGridTemplate(makeLanes({ DONE: 12 }), { state: 'BLOCKED', mode: '80' });

  const blocked = layout.byState.BLOCKED!;
  assert.strictEqual(blocked.isExpanded, true);
  assert.strictEqual(blocked.compressed, false);
  assert.strictEqual(blocked.weight, 80);

  const done = layout.byState.DONE!;
  assert.strictEqual(done.compressed, false);
  assert.ok(done.weight > layout.byState.NEW!.weight);

  for (const emptyState of ['NEW', 'IN_PROGRESS', 'PAUSED', 'IN_REVIEW', 'CANCELLED'] as const) {
    assert.strictEqual(layout.byState[emptyState]!.compressed, true);
  }
});

test('all-empty and all-non-empty neighbor cases sum to 100 and preserve 80% < 50% neighbor share', () => {
  const allEmpty50 = computeLaneGridTemplate(makeLanes({ DONE: 20 }), { state: 'DONE', mode: '50' });
  const allEmpty80 = computeLaneGridTemplate(makeLanes({ DONE: 20 }), { state: 'DONE', mode: '80' });

  assert.ok(Math.abs(sumWeights(allEmpty50.lanes.map((lane) => lane.weight)) - 100) < 1e-9);
  assert.ok(Math.abs(sumWeights(allEmpty80.lanes.map((lane) => lane.weight)) - 100) < 1e-9);
  assert.ok(allEmpty80.byState.NEW!.weight < allEmpty50.byState.NEW!.weight);
  assert.strictEqual(allEmpty80.byState.NEW!.compressed, true);

  const allOccupiedCounts = Object.fromEntries(ALL_TASK_STATES.map((state) => [state, 3])) as Record<TaskState, number>;
  const allOccupied50 = computeLaneGridTemplate(makeLanes(allOccupiedCounts), { state: 'IN_PROGRESS', mode: '50' });
  const allOccupied80 = computeLaneGridTemplate(makeLanes(allOccupiedCounts), { state: 'IN_PROGRESS', mode: '80' });

  assert.ok(Math.abs(sumWeights(allOccupied50.lanes.map((lane) => lane.weight)) - 100) < 1e-9);
  assert.ok(Math.abs(sumWeights(allOccupied80.lanes.map((lane) => lane.weight)) - 100) < 1e-9);
  assert.strictEqual(allOccupied80.byState.DONE!.compressed, false);
  assert.ok(allOccupied80.byState.DONE!.weight < allOccupied50.byState.DONE!.weight);
});

test('edge cases: unknown expanded state falls back to equal columns, empty lane list returns empty layout', () => {
  const missingTarget = computeLaneGridTemplate(
    [{ state: 'NEW', count: 1 }, { state: 'DONE', count: 5 }],
    { state: 'BLOCKED', mode: '80' },
  );
  assert.strictEqual(missingTarget.gridTemplateColumns, 'repeat(2, minmax(190px, 1fr))');
  assert.strictEqual(missingTarget.lanes.every((lane) => !lane.isExpanded && !lane.compressed), true);

  const empty = computeLaneGridTemplate([], { state: 'DONE', mode: '50' });
  assert.strictEqual(empty.gridTemplateColumns, '');
  assert.strictEqual(empty.lanes.length, 0);
});
