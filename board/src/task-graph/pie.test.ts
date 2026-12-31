import assert from 'node:assert/strict';
import test from 'node:test';
import type { Role, TaskState } from '../model.ts';
import { carryOver } from './carry.ts';
import { createGraph, isHot, setOptions, startLayout, tick, warm, type Graph, type TaskNode } from './forces.ts';
import type { GraphData } from './graphData.ts';
import { changeOptions, flyHome, keepPlaces } from './home.ts';
import { createGraphMemory } from './memory.ts';
import { BY_ROLE, BY_STATE, createPie } from './pie.ts';
import { headingsOf, headingText, widthOf } from './piePaint.ts';
import { moveRuns } from './run.ts';
import { canPart, HEADING, shareIn } from './sectors.ts';

const size = { w: 1204, h: 798 };
const STATES: TaskState[] = ['DONE', 'DONE', 'DONE', 'IN_PROGRESS', 'DONE', 'NEW', 'IN_REVIEW', 'DONE'];
const ROLES: Role[][] = [['CODER'], ['CODER', 'CODER', 'REVIEWER'], ['ANALYST'], [], ['CODER', 'TESTER'], ['CODER', 'CODER']];

/** Forty-two tasks: one in PAUSED, none in BLOCKED or CANCELLED; the tester has the fewest tickets of all. */
function data(): GraphData {
  const ids = Array.from({ length: 42 }, (_, i) => i + 1);
  return {
    tasks: ids.map((id) => ({ id, title: `Task ${id}`, state: id === 40 ? 'PAUSED' : STATES[id % 8] })),
    tickets: ids.flatMap((id) => ROLES[id % 6].map((role, i) => ({ id: `T${id}-${i}`, taskId: id, role, title: 'Ticket', state: 'DONE' }))),
    taskEdges: ids.slice(1, 40).map((id) => ({ kind: 'related', from: (id % 4) + 1 === id ? 1 : (id % 4) + 1, to: id, weight: 0 })),
    ticketEdges: [],
  };
}

type PieView = 'states' | 'roles';
/** A graph with the sectors, moved frame by frame without the picture. */
function stage(at = size) {
  const memory = createGraphMemory(), views = { states: createPie(BY_STATE), roles: createPie(BY_ROLE) };
  const on = {
    graph: createGraph(data(), {}), views,
    show(view: PieView | 'graph') { changeOptions(on.graph, { view }, { memory, field: view === 'graph' ? null : views[view], data: data(), size: at }); },
    update(next: GraphData) { on.graph = carryOver(on.graph, next).graph; },
    rest(frames = 3000) {
      for (let i = 0; i < frames; i++) {
        const moving = Object.values(views).map((pie) => { pie.alpha = on.graph.field === pie ? 1 : 0; return pie.move(on.graph, .1); }).includes(true);
        if (!isHot(on.graph)) { if (moving) continue; return; }
        if (on.graph.home) flyHome(on.graph); else tick(on.graph, at);
        if (!isHot(on.graph)) keepPlaces(on.graph, memory);
      }
      assert.ok(frames < 3000, 'the graph has not come to rest');
    },
  };
  for (const pie of Object.values(views)) pie.resize(at, at.w < 760);
  startLayout(on.graph, at);
  keepPlaces(on.graph, memory);
  return on;
}

const placesOf = (graph: Graph) => graph.liveNodes.map((n) => [n.id, n.x, n.y]);
function taskOf(graph: Graph, id: number): TaskNode {
  const task = graph.tasks.find((t) => t.id === id);
  assert.ok(task);
  return task;
}
function regionNamed(on: ReturnType<typeof stage>, view: PieView, name: string) {
  const region = on.views[view].regions.find((r) => r.name === name);
  assert.ok(region);
  return region;
}
const membersOf = (on: ReturnType<typeof stage>, view: PieView, name: string) => regionNamed(on, view, name).members.map((t) => t.id);

/** Every circle is in its sector, and none lies on another. */
function assertTidy(on: ReturnType<typeof stage>, view: PieView) {
  const all = on.views[view].regions.flatMap((r) => r.members);
  assert.equal(all.length, on.graph.tasks.length, 'the sectors have every task');
  for (const r of on.views[view].regions) for (const t of r.members) for (const n of [t, ...t.tickets.filter((k) => k.on)]) {
    const far = Math.hypot(n.x, n.y), { u } = shareIn(r.now, n), aside = Math.min(u, 1 - u) * (r.now.to - r.now.from);
    assert.ok(far + n.rTo < r.now.r + .5 && (aside > Math.PI / 2 ? far : far * Math.sin(aside)) > n.rTo - .5, `${n.id} is outside of ${r.name}`);
  }
  for (const [i, a] of all.entries()) {
    const under = all.slice(i + 1).find((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.rTo + b.rTo - .5);
    assert.ok(!under, `${a.id} lies on ${under?.id}`);
  }
}

test('the tasks fly into the sectors of their states and of their main roles, on a computer and on a phone', () => {
  for (const at of [size, { w: 390, h: 610 }]) {
    const on = stage(at);
    for (const view of ['states', 'roles'] as const) {
      on.show(view); on.rest(); assertTidy(on, view);
      setOptions(on.graph, { mode: 'tickets' }); on.rest(); assertTidy(on, view);
      setOptions(on.graph, { mode: 'tasks' });
    }
    assert.deepStrictEqual(membersOf(on, 'states', 'PAUSED'), [40]);
    assert.deepStrictEqual(membersOf(on, 'states', 'BLOCKED'), []);
    // One ticket of CODER and one of TESTER: the rarer role takes the task.
    assert.deepStrictEqual(membersOf(on, 'roles', 'TESTER'), [4, 10, 16, 22, 28, 34, 40]);
    assert.deepStrictEqual(membersOf(on, 'roles', 'NO TICKETS'), [3, 9, 15, 21, 27, 33, 39]);
  }
});

test('back in the graph every circle stands exactly where it stood, also after ways broken off', () => {
  for (const frames of [3000, 5, 40]) {
    const on = stage(), before = placesOf(on.graph);
    for (const view of ['states', 'roles', 'graph', 'roles', 'states', 'graph'] as const) { on.show(view); on.rest(frames); }
    on.rest();
    assert.deepStrictEqual(placesOf(on.graph), before);
  }
});

test('a circle too large for its thin sector gets smaller there, and has its size again elsewhere', () => {
  const on = stage({ w: 844, h: 230 }), t = taskOf(on.graph, 40), full = t.rTo;
  on.show('states'); on.rest();
  assert.ok(t.rTo < full * .9, `${t.rTo} of ${full}`);
  assert.equal(taskOf(on.graph, 1).rTo, stage().graph.tasks[0].rTo, 'one in a wide sector stays as large as it was');
  on.show('graph'); on.rest();
  assert.equal(t.rTo, full);
});

test('another state or another main role sends one circle to its new sector, and the others almost stay', () => {
  const cases: [PieView, string, (next: GraphData) => void][] = [
    // The only task of PAUSED goes to the empty BLOCKED.
    ['states', 'BLOCKED', (next) => { next.tasks[39].state = 'BLOCKED'; }],
    // A second ticket of CODER outweighs the one of TESTER; the state is the same.
    ['roles', 'CODER', (next) => { next.tickets.push({ id: 'T-new', taskId: 40, role: 'CODER', title: 'Ticket', state: 'NEW' }); }],
  ];
  for (const [view, name, edit] of cases) {
    const on = stage();
    on.show(view); on.rest();
    const before = new Map(on.graph.tasks.map((t) => [t.id, [t.x, t.y]])), next = data();
    edit(next); on.update(next);
    assert.deepStrictEqual(on.graph.tasks.filter((t) => t.trip).map((t) => t.id), [40], 'only this one flies');
    on.rest(); assertTidy(on, view);
    assert.ok(membersOf(on, view, name).includes(40));
    const gone = on.graph.tasks.filter((t) => t.id !== 40).map((t) => { const [x, y] = before.get(t.id) ?? [NaN]; return Math.hypot(t.x - x, t.y - y); }).sort((a, b) => a - b);
    assert.ok(gone[gone.length >> 1] < 12, `half of the others went ${gone[gone.length >> 1]}`);
  }
});

test('tasks that come and go, in the middle of a flight too, change the angles, and all find a place', () => {
  for (const frames of [3000, 10]) for (const view of ['states', 'roles'] as const) {
    const on = stage(), next = data();
    on.show(view); on.rest(frames);
    next.tasks = next.tasks.filter((t) => t.id !== 40);
    next.tickets = next.tickets.filter((t) => t.taskId !== 40);
    next.tasks.push(...[50, 51, 52].map((id) => ({ id, title: 'New', state: 'CANCELLED' as const })));
    on.update(next); on.rest(); assertTidy(on, view);
    for (const r of on.views[view].regions) assert.ok(Math.abs((r.now.to - r.now.from) / (2 * Math.PI) - r.members.length / 44) < 1e-3, r.name);
  }
});

test('a task dropped outside of its sector goes back into it, near to where it was taken', () => {
  const on = stage(), pie = on.views.states;
  on.show('states'); on.rest();
  const t = taskOf(on.graph, 1), from = pie.shareAt(t), at = pie.placeOf(t, from);
  Object.assign(t, { x: 380, y: 60 });
  pie.putDown(on.graph, t, from); warm(on.graph, .3); on.rest(); assertTidy(on, 'states');
  assert.ok(Math.hypot(t.x - at.x, t.y - at.y) < 60);
});

test('on a phone every heading is in the window and on no other, also with most sectors empty', () => {
  const boards: [string, TaskState[]][] = [
    ['two states of seven', ['NEW', 'NEW', 'NEW', 'NEW', 'NEW', 'IN_PROGRESS', 'IN_PROGRESS', 'IN_PROGRESS']],
    ['one full sector', Array<TaskState>(12).fill('NEW')],
    ['no task', []],
  ];
  // A high window, where the width limits the circle, and a low one, where the height does.
  for (const at of [{ w: 390, h: 610 }, { w: 390, h: 430 }]) for (const [board, states] of boards) for (const view of ['states', 'roles'] as const) {
    const name = `${board}, ${at.h} high`;
    const on = stage(at), pie = on.views[view];
    on.show(view);
    on.update({ tasks: states.map((state, i) => ({ id: i + 1, title: 'Task', state })), tickets: [], taskEdges: [], ticketEdges: [] });
    on.rest();
    const cam = pie.frame(at), disc = { x: cam.x, y: cam.y, r: pie.regions[0].now.r * cam.k };
    const list = headingsOf(pie.regions.map((r) => r.now), pie.regions.map((r) => widthOf(headingText(r))), disc, pie.z * cam.k, pie.size);
    for (const [i, a] of list.entries()) {
      const what = `${name}, ${view}: the heading of ${pie.regions[i].name}`;
      assert.ok(a.x >= 0 && a.x + a.w <= at.w && a.y >= HEADING / 2 && a.y <= at.h - HEADING / 2, `${what} is cut off at ${a.x.toFixed(0)}, ${a.y.toFixed(0)}`);
      assert.ok(!list.slice(i + 1).some((b) => a.x < b.x + b.w && b.x < a.x + a.w && Math.abs(a.y - b.y) < HEADING - .5), `${what} lies on another`);
    }
    assert.ok(disc.y + disc.r <= at.h, `${name}, ${view}: the circle is cut off`);
  }
});

test('a task caught on its way and dropped outside flies to a place where the walls let it stay', () => {
  const on = stage(), pie = on.views.states;
  on.show('states'); on.rest();
  const t = taskOf(on.graph, 40);
  Object.assign(t, { x: 380, y: 60 });
  // The share of a place outside the sector: it was taken there on its way.
  pie.putDown(on.graph, t, { u: 1.6, v: .5 });
  assert.ok(t.goal);
  const goal = pie.placeOf(t, t.goal), held = pie.inside(t, goal, t.room + 1, 5);
  assert.ok(Math.hypot(held.x - goal.x, held.y - goal.y) < 1e-6, `the walls move it from its goal by ${Math.hypot(held.x - goal.x, held.y - goal.y)}`);
});

test('a change of the board does not send the circles of a sector too tight for them flying', () => {
  const on = stage({ w: 390, h: 610 }), ids = Array.from({ length: 43 }, (_, i) => i + 1);
  // Three tasks with six tickets each in a fourteenth of the circle: they have no room to part.
  const board = (title: string): GraphData => ({
    tasks: ids.map((id) => ({ id, title, state: id > 40 ? 'NEW' : 'DONE' })),
    tickets: ids.slice(40).flatMap((id) => Array.from({ length: 6 }, (_, i) => ({ id: `T${id}-${i}`, taskId: id, role: 'CODER', title: 'Ticket', state: 'DONE' }))),
    taskEdges: [], ticketEdges: [],
  });
  setOptions(on.graph, { mode: 'tickets' });
  on.update(board('Task'));
  on.show('states'); on.rest();
  const tight = regionNamed(on, 'states', 'NEW');
  assert.equal(canPart(tight.to, tight.members.map((t) => ({ x: t.x, y: t.y, r: t.room }))), false, 'the sector is no longer too tight for this test');
  on.update(board('Renamed'));
  assert.deepStrictEqual(on.graph.tasks.filter((t) => t.trip).map((t) => t.id), []);
});

test('a task left by the hand inside its sector slides to its place without a run; one dropped outside runs back', () => {
  for (const [isInside, expected] of [[true, false], [false, true]]) {
    const on = stage(), pie = on.views.states;
    on.show('states'); on.rest();
    const t = taskOf(on.graph, 40), from = pie.shareAt(t);
    // Inside, but with its circle over a side of the sector.
    Object.assign(t, isInside ? pie.placeOf(t, { u: .01, v: .8 }) : { x: 380, y: 60 });
    pie.putDown(on.graph, t, from); warm(on.graph, .3);
    let ran = false;
    for (let i = 0; i < 100; i++) {
      moveRuns(on.graph, 1, 7, true);
      ran ||= t.run !== null;
      if (isHot(on.graph)) tick(on.graph, size);
    }
    assert.equal(ran, expected, isInside ? 'inside' : 'outside');
    assert.equal(t.byHand, false, 'the mark of the hand has stayed after the way');
  }
});
