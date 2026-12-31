import assert from 'node:assert/strict';
import test from 'node:test';
import { distanceTo, figureOf } from './figure.ts';
import { createGraph, type TaskNode } from './forces.ts';
import { figureNow, moveRuns, pointNow, poseOf, puffOf } from './run.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const FRAME = 1000 / 60;

/** Tasks without links that stand at one place, each on the way. */
function fliers(count = 1) {
  const tasks = Array.from({ length: count }, (_, i) => ({ id: i + 1, title: 'Task', state: 'NEW' as const }));
  const graph = createGraph({ tasks, tickets: [], taskEdges: [], ticketEdges: [] }, { alone: true });
  for (const t of graph.tasks) t.trip = 1;
  moveRuns(graph, 1, FRAME, true);
  /** Moves all tasks by so many of their radii a second; tells whether the last frame asks for another one. */
  const go = (speed: number, time: number, ms = FRAME) => {
    let busy = false;
    for (let left = time; left > ms / 2; left -= ms) {
      for (const t of graph.tasks) { t.x += t.rTo * speed * ms / 1000; t.px = t.x; }
      busy = moveRuns(graph, 1, ms, true);
    }
    return busy;
  };
  return { graph, go, task: graph.tasks[0] };
}
const stepsOf = (t: TaskNode) => t.run?.steps ?? 0;

test('the steps come from the way: a standing snowman makes none, a slow one fewer in a second than a fast one', () => {
  const [none, slow, fast, fastest] = [0, 1, 10, 1000].map((speed) => {
    const { go, task } = fliers();
    go(speed, 1000);
    return stepsOf(task);
  });
  assert.equal(none, 0);
  assert.ok(slow > 1 && slow < fast / 2 && fast < fastest, `${slow}, ${fast}, ${fastest}`);
  // The eye can follow them at any speed.
  assert.ok(fastest < 8, `${fastest} in a second`);
});

test('the steps do not depend on how often the frames come', () => {
  const [seldom, often] = [40, 8].map((ms) => {
    const { go, task } = fliers();
    go(6, 800, ms);
    return stepsOf(task);
  });
  near(seldom, often);
});

test('a snowman waddles on in the crowd after the flight, then plumps down in a puff, and then nothing asks for frames', () => {
  const { go, task } = fliers();
  const figure = figureOf('task', 10, 'snow');
  go(10, 1000);
  task.trip = 0;
  assert.equal(go(10, 300), true);
  assert.equal(puffOf(task, figure), null, 'it still moves');
  let sat = 0, lowest = 0, thick = 2;
  while (go(0, FRAME)) {
    const puff = puffOf(task, figure), sunk = poseOf(task)?.sunk ?? 0;
    if (!puff) continue;
    assert.ok(puff.alpha <= thick, 'the puff gets thicker');
    thick = puff.alpha;
    if (sunk > .001) sat += FRAME;
    lowest = Math.max(lowest, sunk);
  }
  assert.ok(lowest > .95, `sunk by ${lowest}`);
  assert.ok(sat > 200 && sat < 350, `a landing of ${sat} ms`);
  assert.ok(thick < .1, `the puff is gone at ${thick}`);
  assert.equal(task.run, null);
  assert.equal(poseOf(task), null);
});

test('a new flight before the landing goes on with the run, and there is no puff', () => {
  const { go, task } = fliers();
  go(10, 500);
  const steps = stepsOf(task);
  task.trip = 0;
  go(0, 50);
  task.trip = 1;
  for (let i = 0; i < 30; i++) {
    go(10, FRAME);
    assert.equal(puffOf(task, figureOf('task', 10, 'snow')), null);
  }
  assert.ok(stepsOf(task) > steps);
});

test('only a flight is a run: not the settling of the forces, a drag, a view of circles or less motion', () => {
  const settling = fliers();
  settling.task.trip = 0; settling.task.run = null;
  settling.go(5, 200);
  assert.equal(settling.task.run, null);
  const dragged = fliers();
  dragged.go(5, 200);
  dragged.task.held = true;
  assert.equal(dragged.go(5, 200), false);
  assert.equal(dragged.task.run, null);
  const still = fliers();
  assert.equal(moveRuns(still.graph, 1, FRAME, false), false);
  assert.equal(still.task.run, null);
});

test('neighbours that go side by side are not in step', () => {
  const { graph, go } = fliers(2);
  go(10, 500);
  const [a, b] = graph.tasks.map((t) => poseOf(t)?.lean ?? 0);
  assert.ok(Math.abs(a - b) > .3, `${a} and ${b}`);
});

test('the figure is where it is seen: its head leans over the base, and a landing brings it down', () => {
  const { go, task } = fliers();
  const figure = figureOf('task', 10, 'snow'), [, head] = figure.parts;
  assert.ok(task.run);
  // Half a step from the upright: the farthest to a side.
  task.run.steps = 1.5 - .618;
  assert.ok(Math.abs(poseOf(task)?.lean ?? 0) > .8);
  const base = pointNow(task, figure, 0, figure.bottom), top = figureNow(task, figure).parts[1];
  near(base.x, 0);
  assert.ok(base.y < figure.bottom && base.y > figure.bottom - 2, 'it hops a little');
  assert.ok(Math.abs(top.x) > 3, `the head is ${top.x} aside`);
  assert.ok(distanceTo(figureNow(task, figure), top.x, top.y) < -head.r + 1e-9);
  go(10, 500);
  task.run.landed = 100;
  assert.ok(figureNow(task, figure).parts[1].y > head.y + 3);
  near(pointNow(task, figure, 0, figure.bottom).y, figure.bottom);
});
