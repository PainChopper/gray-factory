import assert from 'node:assert/strict';
import test from 'node:test';
import type { BoardTask, TaskLink, TaskState } from './model.ts';
import { NO_SELECTION, blockTone, dropPointed, enterFolder, followLink, goBack, markCentred, openBlockers, openLink, pickTask, revealDelta, taskLinkGroups } from './taskLinks.ts';

function linked(id: number, state: TaskState): BoardTask {
  return {
    id,
    externalId: null,
    title: `Task ${id}`,
    description: null,
    claimedInSessionId: null,
    state,
    createdAt: '2026-12-22T10:00:00Z',
    updatedAt: '2026-12-22T10:00:00Z',
    createdByClient: null,
    createdInSessionId: null,
    claimedByClient: null,
    lastMovedByClient: null,
    lastMovedInSessionId: null,
    returns: [],
  };
}

const byId = (...tasks: BoardTask[]) => new Map(tasks.map((task) => [task.id, task]));
const blocks = (fromTaskId: number, toTaskId: number): TaskLink => ({ kind: 'BLOCKS', fromTaskId, toTaskId });
const related = (fromTaskId: number, toTaskId: number): TaskLink => ({ kind: 'RELATED', fromTaskId, toTaskId });

test('the look of a blocking link follows the states of both tasks', () => {
  const cases: [waiting: TaskState, blocker: TaskState, tone: string][] = [
    ['NEW', 'NEW', 'open'],
    ['IN_PROGRESS', 'IN_REVIEW', 'open'],
    ['IN_REVIEW', 'BLOCKED', 'open'],
    ['NEW', 'DONE', 'done'],
    ['DONE', 'DONE', 'done'],
    ['NEW', 'CANCELLED', 'cancelled'],
    ['DONE', 'CANCELLED', 'cancelled'],
    ['DONE', 'IN_PROGRESS', 'moot'],
    ['CANCELLED', 'NEW', 'moot'],
  ];
  assert.deepStrictEqual(cases.map(([waiting, blocker]) => blockTone(waiting, blocker)), cases.map((c) => c[2]));
});

test('the links of a task: waits for, holds, related from either end, larger number first', () => {
  const task = linked(5, 'NEW');
  const tasks = byId(task, linked(2, 'IN_PROGRESS'), linked(3, 'DONE'), linked(4, 'CANCELLED'), linked(6, 'NEW'), linked(7, 'PAUSED'), linked(8, 'DONE'));
  const links = [blocks(2, 5), blocks(4, 5), blocks(3, 5), blocks(5, 6), related(5, 7), related(8, 5), blocks(2, 6), related(99, 5)];

  const groups = taskLinkGroups(task, links, tasks);

  assert.deepStrictEqual(
    groups.map((group) => [group.label, group.chips.map((chip) => `${chip.taskId} ${chip.tone} ${chip.note}`)]),
    [
      ['waits for', ['4 cancelled cancelled, not done', '3 done done', '2 open IN_PROGRESS']],
      ['holds', ['6 open NEW']],
      ['related', ['8 related DONE', '7 related PAUSED']],
    ],
  );
  assert.deepStrictEqual(taskLinkGroups(linked(1, 'NEW'), links, tasks), []);
});

test('a link explains itself; a started task is not said to be unable to start', () => {
  const tooltip = (waiting: TaskState, blocker: TaskState, side: 'waits' | 'holds') => {
    const tasks = byId(linked(15, waiting), linked(12, blocker));
    return taskLinkGroups(tasks.get(side === 'waits' ? 15 : 12)!, [blocks(12, 15)], tasks)[0].chips[0].tooltip;
  };
  assert.strictEqual(tooltip('NEW', 'IN_PROGRESS', 'waits'), '#12 Task 12 \u2014 IN_PROGRESS. #15 cannot be started until it is closed.');
  assert.strictEqual(tooltip('NEW', 'IN_PROGRESS', 'holds'), '#15 Task 15 \u2014 NEW. It cannot be started until #12 is closed.');
  assert.strictEqual(tooltip('PAUSED', 'NEW', 'waits'), '#12 Task 12 \u2014 NEW. It is not closed yet.');
  assert.strictEqual(tooltip('PAUSED', 'NEW', 'holds'), '#15 Task 15 \u2014 PAUSED. #12 is not closed yet.');
  assert.strictEqual(tooltip('NEW', 'CANCELLED', 'waits'), '#12 Task 12 \u2014 cancelled, not done. It no longer blocks.');
});

test('on the blocker side a cancelled mark names the blocker, not the task in the chip', () => {
  const tasks = byId(linked(15, 'NEW'), linked(12, 'CANCELLED'));
  const [chip] = taskLinkGroups(tasks.get(12)!, [blocks(12, 15)], tasks)[0].chips;
  assert.strictEqual(chip.note, 'NEW \u00b7 #12 cancelled, not done');
});

test('the card mark: open blockers of an open task only', () => {
  const tasks = byId(linked(5, 'NEW'), linked(9, 'IN_REVIEW'), linked(2, 'NEW'), linked(3, 'DONE'), linked(4, 'CANCELLED'), linked(6, 'DONE'));
  const links = [blocks(9, 5), blocks(2, 5), blocks(3, 5), blocks(4, 5), blocks(2, 6), related(5, 9), blocks(5, 2)];
  assert.deepStrictEqual(openBlockers(5, links, tasks), [2, 9]);
  assert.deepStrictEqual(openBlockers(6, links, tasks), []);
  assert.deepStrictEqual(openBlockers(9, links, tasks), []);
});

test('following links keeps the way back; picking a card forgets it', () => {
  const walked = followLink(followLink(pickTask(NO_SELECTION, 1), 2), 3);
  assert.deepStrictEqual(walked, { taskId: 3, back: [1, 2], canvas: 3 });
  assert.deepStrictEqual(goBack(walked), { taskId: 2, back: [1], canvas: 4 });
  assert.deepStrictEqual(pickTask(walked, 7), { taskId: 7, back: [], canvas: 4 });
  assert.strictEqual(goBack(NO_SELECTION), NO_SELECTION);
});

test('a folder keeps the canvas, and so does a click on the card of the selected task', () => {
  const entered = enterFolder(followLink(pickTask(NO_SELECTION, 1), 2), 3);
  assert.deepStrictEqual(entered, { taskId: 3, back: [], canvas: 2 });
  assert.deepStrictEqual(pickTask(entered, 3), entered);
});

test('the ticket a link has pointed at is remembered until another task is selected', () => {
  const pointed = openLink(followLink(pickTask(NO_SELECTION, 1), 2), 2, 'T0242');
  assert.deepStrictEqual(pointed, { taskId: 2, back: [], canvas: 2, pointed: { ticketId: 'T0242', centred: false } });
  const centred = markCentred(pointed);
  assert.deepStrictEqual(centred.pointed, { ticketId: 'T0242', centred: true });
  assert.strictEqual(markCentred(centred), centred);
  assert.deepStrictEqual(pickTask(centred, 2), centred);
  for (const left of [pickTask(centred, 3), followLink(centred, 3), enterFolder(centred, 3), openLink(centred, 2, null)]) {
    assert.strictEqual(left.pointed, undefined);
    assert.strictEqual(markCentred(left), left);
  }
  assert.strictEqual(goBack(followLink(centred, 3)).pointed, undefined);
});

test('dropping the pointed ticket keeps the task and the way to it', () => {
  const pointed = openLink(followLink(pickTask(NO_SELECTION, 1), 2), 2, 'T0242');
  const dropped = dropPointed(pointed);
  assert.deepStrictEqual(dropped, { taskId: 2, back: [], canvas: 2 });
  assert.strictEqual(dropPointed(dropped), dropped);
});

test('a lane scrolls just far enough to show the card', () => {
  assert.strictEqual(revealDelta(120, 180, 100, 500), 0);
  assert.strictEqual(revealDelta(40, 100, 100, 500), -60);
  assert.strictEqual(revealDelta(520, 580, 100, 500), 80);
  assert.strictEqual(revealDelta(300, 900, 100, 500), 200);
});
