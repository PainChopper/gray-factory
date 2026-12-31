import assert from 'node:assert/strict';
import test from 'node:test';
import type { TaskState } from '../model.ts';
import { carryOver } from './carry.ts';
import { createGraph, dragTo, isHot, setOptions, startLayout, tick, warm, type Graph, type GraphOptions, type TaskNode, type ViewName } from './forces.ts';
import type { GraphData } from './graphData.ts';
import { createGrid, type Grid } from './grid.ts';
import { changeOptions, flyHome, keepMoved, keepPlaces } from './home.ts';
import { createGraphMemory, type GraphMemory } from './memory.ts';
import { moveRuns } from './run.ts';

const size = { w: 1204, h: 798 };
const STATES: TaskState[] = ['DONE', 'DONE', 'DONE', 'IN_PROGRESS', 'DONE', 'NEW', 'IN_REVIEW', 'DONE'];

/** Forty linked tasks in five states and two without links, with two tickets each. */
function data(): GraphData {
  const ids = Array.from({ length: 42 }, (_, i) => i + 1);
  return {
    tasks: ids.map((id) => ({ id, title: `Task ${id}`, state: id === 40 ? 'PAUSED' : STATES[id % 8] })),
    tickets: ids.flatMap((id) => [0, 1].map((i) => ({ id: `T${id}-${i}`, taskId: id, role: 'CODER', title: 'Ticket', state: 'DONE' }))),
    taskEdges: ids.slice(1, 40).map((id) => ({ kind: 'related', from: (id % 4) + 1 === id ? 1 : (id % 4) + 1, to: id, weight: 0 })),
    ticketEdges: [],
  };
}

interface Stage { graph: Graph; grid: Grid; memory: GraphMemory }
/** What the view of the graph does in a frame, without the picture. */
function frame({ graph, grid, memory }: Stage) {
  const moves = grid.move(graph, .1);
  grid.alpha = graph.field ? 1 : 0;
  if (!isHot(graph)) return moves;
  if (graph.home) flyHome(graph); else tick(graph, size);
  if (!isHot(graph)) keepPlaces(graph, memory);
  return true;
}
function rest(stage: Stage, frames = 3000) {
  for (let i = 0; frame(stage); i++) {
    if (i >= frames) return;
    assert.ok(i < 2999, 'the graph has not come to rest');
  }
}
function stage(of = data()): Stage {
  const memory = createGraphMemory(), graph = createGraph(of, {}), grid = createGrid(memory.tiles);
  grid.resize(size, false);
  startLayout(graph, size);
  keepPlaces(graph, memory);
  return { graph, grid, memory };
}
/** The change of the settings as the view of the graph makes it. */
function change({ graph, grid, memory }: Stage, next: Partial<GraphOptions>) {
  changeOptions(graph, next, { memory, field: grid, data: data(), size });
}
const show = (on: Stage, view: ViewName) => change(on, { view });
function update(on: Stage, next: GraphData) { on.graph = carryOver(on.graph, next).graph; }

const placesOf = (graph: Graph) => graph.liveNodes.map((n) => [n.id, n.x, n.y]);
const taskOf = (graph: Graph, id: number): TaskNode => {
  const task = graph.tasks.find((t) => t.id === id);
  assert.ok(task);
  return task;
};
const boxOf = (grid: Grid, state: TaskState) => {
  const region = grid.regions.get(state);
  assert.ok(region);
  return region;
};
/** Every circle is in the region of its state, and none lies on another. */
function assertTidy({ graph, grid }: Stage) {
  const list = graph.tasks.filter((t) => t.on);
  assert.equal(list.length, graph.tasks.length, 'the regions show every task');
  for (const [i, a] of list.entries()) {
    const { in: r } = boxOf(grid, a.state);
    for (const n of [a, ...a.tickets.filter((k) => k.on)]) {
      assert.ok(n.x - n.rTo > r.x - .5 && n.x + n.rTo < r.x + r.w + .5 && n.y - n.rTo > r.y - .5 && n.y + n.rTo < r.y + r.h + .5, `${n.id} is outside ${a.state}`);
    }
    const under = list.slice(i + 1).find((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.rTo + b.rTo - .5);
    assert.ok(!under, `${a.id} lies on ${under?.id}`);
  }
}

test('the tasks fly into the regions of their states, with and without tickets', () => {
  for (const view of ['kanban', 'tiles'] as const) {
    const on = stage();
    show(on, view); rest(on); assertTidy(on);
    setOptions(on.graph, { mode: 'tickets' }); rest(on); assertTidy(on);
  }
});

test('back in the graph every circle stands exactly where it stood, also after a way broken off', () => {
  for (const frames of [3000, 5, 40]) {
    const on = stage(), before = placesOf(on.graph);
    for (const view of ['kanban', 'tiles', 'graph', 'tiles', 'graph'] as const) { show(on, view); rest(on, frames); }
    rest(on);
    assert.deepStrictEqual(placesOf(on.graph), before);
  }
});

test('a setting changed and taken back in other views does not lose the places', () => {
  const on = stage(), before = placesOf(on.graph);
  // The tasks without links come in among the others, and the reader does not wait for that to end.
  setOptions(on.graph, { alone: true }); rest(on, 5);
  show(on, 'kanban'); rest(on, 5);
  show(on, 'graph'); rest(on, 5);
  change(on, { alone: false });
  show(on, 'kanban'); rest(on);
  show(on, 'graph'); rest(on);
  assert.deepStrictEqual(placesOf(on.graph), before);
});

test('a circle moved by hand on the way back is kept where it was put', () => {
  const on = stage(), before = placesOf(on.graph), t = taskOf(on.graph, 9);
  show(on, 'kanban'); rest(on); show(on, 'graph'); rest(on, 5);
  t.held = true; t.trip = 0; dragTo(t, t.x + 7, t.y + 400); t.held = false;
  const put = [t.x, t.y];
  keepMoved(on.graph, on.memory, t);
  show(on, 'tiles'); rest(on); show(on, 'graph');
  for (let i = 0; on.graph.home; i++) { assert.ok(i < 1000); frame(on); }
  assert.deepStrictEqual([t.x, t.y], put);
  assert.deepStrictEqual(placesOf(on.graph).filter(([id]) => id !== 9), before.filter(([id]) => id !== 9));
});

test('a task that changes its state flies to its new region, and the others almost stay', () => {
  for (const view of ['kanban', 'tiles'] as const) {
    const on = stage();
    show(on, view); rest(on);
    const before = new Map(on.graph.tasks.map((t) => [t.id, [t.x, t.y]])), next = data();
    // The only task of PAUSED goes to the empty BLOCKED.
    next.tasks[39].state = 'BLOCKED';
    update(on, next);
    const t = taskOf(on.graph, 40), was = [t.x, t.y];
    frame(on);
    assert.ok(Math.hypot(t.x - was[0], t.y - was[1]) < 30, 'it does not jump');
    rest(on); assertTidy(on);
    const gone = on.graph.tasks.filter((o) => o.state === 'DONE').map((o) => { const [x, y] = before.get(o.id) ?? [NaN]; return Math.hypot(o.x - x, o.y - y); }).sort((a, b) => a - b);
    assert.ok(gone[gone.length >> 1] < 5, `half of DONE went ${gone[gone.length >> 1]}`);
  }
});

test('a new task comes into its region and a removed one leaves it, also in the middle of a flight', () => {
  for (const frames of [3000, 10]) {
    const on = stage();
    show(on, 'kanban'); rest(on, frames);
    const next = data();
    next.tasks = next.tasks.filter((t) => t.id !== 5).concat({ id: 99, title: 'New', state: 'CANCELLED' });
    next.taskEdges = next.taskEdges.filter((e) => e.from !== 5 && e.to !== 5);
    next.tickets = next.tickets.filter((t) => t.taskId !== 5);
    update(on, next); rest(on); assertTidy(on);
    assert.deepStrictEqual(boxOf(on.grid, 'CANCELLED').members.map((t) => t.id), [99]);
  }
});

/** Puts a task down at a part of the region of its state. */
function put(on: Stage, id: number, u: number, v: number) {
  const t = taskOf(on.graph, id), from = on.grid.shareAt(t), { in: r } = boxOf(on.grid, t.state);
  t.held = true; dragTo(t, r.x + u * r.w, r.y + v * r.h); t.held = false;
  on.grid.putDown(on.graph, t, from);
  warm(on.graph, .3);
  rest(on);
  return t;
}

test('a task put down in a tile stays there until it changes its state or is reset', () => {
  const on = stage();
  show(on, 'tiles'); rest(on);
  assert.equal(on.grid.isArranged(), false);
  put(on, 1, .3, .7); assertTidy(on);
  const share = () => { const { u, v } = on.grid.shareAt(taskOf(on.graph, 1)); return [u.toFixed(3), v.toFixed(3)]; };
  assert.deepStrictEqual(share(), ['0.300', '0.700']);
  show(on, 'kanban'); rest(on); show(on, 'tiles'); rest(on);
  assert.deepStrictEqual(share(), ['0.300', '0.700']);
  const next = data(); next.tasks[0].state = 'NEW';
  update(on, next); rest(on); assertTidy(on);
  assert.equal(taskOf(on.graph, 1).pin, null);
  assert.equal(on.grid.isArranged(), false);
});

test('a task put down before one in the corner does not hold it there', () => {
  const on = stage();
  show(on, 'tiles'); rest(on);
  const caught = put(on, 1, 0, 0), { in: r } = boxOf(on.grid, 'DONE');
  on.memory.tiles.pins.clear(); on.grid.arrange(on.graph);
  // On the diagonal of the corner, so near that there is no way out past it.
  put(on, 2, 1.8 * caught.room / r.w, 1.8 * caught.room / r.h); assertTidy(on);
});

test('a task dropped outside its region goes back into it', () => {
  const on = stage();
  show(on, 'tiles'); rest(on);
  put(on, 1, -1, .5); assertTidy(on);
  assert.equal(on.grid.isArranged(), false);
});

test('a tile dragged by its head takes another place in its layer, and reset puts it back', () => {
  const on = stage(), { grid, graph } = on;
  show(on, 'tiles'); rest(on);
  const middle = () => (['IN_PROGRESS', 'IN_REVIEW'] satisfies TaskState[]).sort((a, b) => {
    const p = boxOf(grid, a).out, q = boxOf(grid, b).out;
    return p.y - q.y || p.x - q.x;
  });
  const [top, low] = middle(), from = { ...boxOf(grid, low).out }, to = { ...boxOf(grid, top).out };
  const start = { x: from.x + 30, y: from.y + 8 };
  assert.equal(grid.tileAt(start), low);
  assert.equal(grid.tileAt({ x: start.x, y: from.y + from.h - 2 }), null);
  grid.takeTile(low, start);
  // Over another layer it keeps its place.
  const done = boxOf(grid, 'DONE').out;
  assert.equal(grid.dragTile(graph, { x: done.x + 40, y: done.y + 40 }), false);
  assert.equal(grid.dragTile(graph, { x: to.x + 30, y: to.y + 2 }), true);
  grid.arrange(graph); grid.lift = null; rest(on);
  assert.deepStrictEqual(middle(), [low, top]);
  assert.equal(grid.isArranged(), true);
  assertTidy(on);
  grid.reset(); grid.arrange(graph); rest(on);
  assert.deepStrictEqual(middle(), [top, low]);
  assert.equal(grid.isArranged(), false);
});

test('a circle moved by hand before its mode has come to rest is kept where it was put', () => {
  const on = stage(), { graph, memory } = on;
  setOptions(graph, { mode: 'tickets' }); rest(on, 5);
  const t = taskOf(graph, 9);
  t.held = true; dragTo(t, t.x + 7, t.y + 400); t.held = false;
  const put = [t.x, t.y];
  keepMoved(graph, memory, t);
  show(on, 'kanban'); rest(on); show(on, 'graph');
  for (let i = 0; graph.home; i++) { assert.ok(i < 1000); frame(on); }
  assert.deepStrictEqual([t.x, t.y], put);
});

test('a circle moved while its mode is shown for the first time and the others fly leaves the tickets beside their tasks', () => {
  const on = stage(), { graph, memory } = on;
  show(on, 'kanban'); rest(on);
  setOptions(graph, { mode: 'tickets' }); rest(on);
  // Only what is seen flies.
  for (const n of graph.nodes) n.vis = 1;
  show(on, 'graph'); rest(on, 8);
  const t = taskOf(graph, 9);
  t.held = true; t.trip = 0; dragTo(t, t.x + 7, t.y + 100); t.held = false;
  keepMoved(graph, memory, t);
  assert.ok(graph.tasks.some((o) => o.trip), 'the others are on the way');
  show(on, 'kanban'); rest(on); show(on, 'graph');
  for (let i = 0; graph.home; i++) { assert.ok(i < 1000); frame(on); }
  const far = Math.max(...graph.tickets.map((k) => Math.hypot(k.x - k.task.x, k.y - k.task.y) - k.task.room));
  assert.ok(far < 30, `a ticket is ${far} away from the room of its task`);
});

test('a pinned task dropped outside its tile flies back to its pin, as near to the walls as they let it be', () => {
  const on = stage();
  show(on, 'tiles'); rest(on);
  const t = taskOf(on.graph, 1);
  // In the corner, where a tile that has got smaller since would leave a pin too near to the walls.
  t.pin = { u: 0, v: 0 };
  Object.assign(t, { x: -4000, y: -4000 });
  on.grid.putDown(on.graph, t, { u: .5, v: .5 });
  assert.deepStrictEqual(t.pin, { u: 0, v: 0 });
  assert.ok(t.goal);
  const goal = on.grid.placeOf(t, t.goal), held = on.grid.inside(t, on.grid.placeOf(t, t.pin), t.room + 1, 0);
  assert.ok(Math.hypot(held.x - goal.x, held.y - goal.y) < 1e-6, `${goal.x}, ${goal.y} and not ${held.x}, ${held.y}`);
});

test('a task caught on its way and dropped outside flies to a place where the walls let it stay', () => {
  for (const view of ['kanban', 'tiles'] as const) {
    const on = stage();
    show(on, view); rest(on);
    const t = taskOf(on.graph, 1);
    Object.assign(t, { x: -4000, y: -4000 });
    // The share of a place outside the region: it was taken there on its way.
    on.grid.putDown(on.graph, t, { u: -.7, v: .5 });
    assert.ok(t.goal);
    const goal = on.grid.placeOf(t, t.goal), held = on.grid.inside(t, goal, t.room + 1, 5);
    assert.ok(Math.hypot(held.x - goal.x, held.y - goal.y) < 1e-6, `${view}: the walls move it from its goal by ${Math.hypot(held.x - goal.x, held.y - goal.y)}`);
  }
});

/** The steps of the forces after a drop, with the runs looked at before each, as by frames that come more often; true if one has run. */
function runsAfterDrop(stage: Stage, task: number) {
  let ran = false;
  for (let i = 0; i < 100; i++) {
    moveRuns(stage.graph, 1, 7, true);
    ran ||= taskOf(stage.graph, task).run !== null;
    frame(stage);
  }
  return ran;
}

test('a task left by the hand over a wall of its region slides in without a run; one dropped outside runs back', () => {
  for (const view of ['kanban', 'tiles'] as const) for (const [isInside, expected] of [[true, false], [false, true]]) {
    const on = stage();
    show(on, view); rest(on);
    const t = taskOf(on.graph, 1), from = on.grid.shareAt(t), { in: r } = on.grid.regions.get(t.state)!;
    Object.assign(t, isInside ? { x: r.x + 1, y: r.y + 1 } : { x: -4000, y: -4000 });
    on.grid.putDown(on.graph, t, from); warm(on.graph, .3);
    assert.equal(runsAfterDrop(on, 1), expected, `${view}, ${isInside ? 'inside' : 'outside'}`);
    assert.equal(t.byHand, false, `${view}: the mark of the hand has stayed after the way`);
  }
});
