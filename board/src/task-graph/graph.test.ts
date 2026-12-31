import assert from 'node:assert/strict';
import test from 'node:test';
import type { BoardAddress } from '../boardAddress.ts';
import { frameOf } from './camera.ts';
import { layoutOf } from './carry.ts';
import { figureOf, HEAD, SNOWMAN_NODE, type GraphLook } from './figure.ts';
import { createGraph, type GraphOptions } from './forces.ts';
import { createGraphView } from './graph.ts';
import type { GraphData } from './graphData.ts';
import { createGraphMemory } from './memory.ts';
import { DEFAULT_VALUES, type PanelValues, type TaskRow } from './panels.ts';

// The window of the browser, as much of it as the graph asks for. Less motion, so a frame puts everything at its goal.
const frames = new Map<number, (now: number) => void>();
let asked = 0, now = 0, observers = 0;
let observed = () => {};
/** The reader has asked for less motion. */
let lessMotion = true;
/** The timers of the window: they run when the test lets the time pass. */
const timers = new Map<number, { at: number; run: () => void }>();
let timerIds = 0, clock = 0;
function pass(ms: number) {
  clock += ms;
  for (const [id, timer] of timers) if (timer.at <= clock) { timers.delete(id); timer.run(); }
}

/** A 2d context that draws nothing and notes where the pictures of the names, those with outlined text, are put. */
function createContext(drawn: string[], canvas: { isName?: boolean } = {}) {
  const own: Record<string | symbol, unknown> = {
    measureText: (text: string) => ({ width: text.length * 6 }),
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
    strokeText: () => { canvas.isName = true; },
    drawImage: (picture: { isName?: boolean }, ...box: number[]) => { if (picture.isName) drawn.push(box.map((v) => v.toFixed(1)).join(' ')); },
    clearRect: () => { drawn.length = 0; },
    fillRect: () => { drawn.length = 0; },
  };
  return new Proxy(own, { get: (o, key) => (key in o ? o[key] : () => {}) });
}

Object.assign(globalThis, {
  window: Object.assign(new EventTarget(), {
    devicePixelRatio: 1,
    matchMedia: () => Object.assign(new EventTarget(), { matches: lessMotion }),
    requestAnimationFrame: (f: (now: number) => void) => { frames.set(++asked, f); return asked; },
    cancelAnimationFrame: (id: number) => { frames.delete(id); },
    setTimeout: (run: () => void, ms: number) => { timers.set(++timerIds, { at: clock + ms, run }); return timerIds; },
    clearTimeout: (id: number) => { timers.delete(id); },
  }),
  Path2D: class {},
  document: { createElement: () => { const canvas: { isName?: boolean; getContext: () => object } = { getContext: () => createContext([], canvas) }; return canvas; } },
  ResizeObserver: class {
    constructor(f: () => void) { observed = f; }
    observe() { observers++; }
    disconnect() { observers--; }
  },
});

/** The time between two frames. */
let frameTime = 1000 / 60;

/** Runs the frames until no more are asked for. */
function rest() {
  for (let i = 0; frames.size; i++) {
    assert.ok(i < 2000, 'the graph does not come to rest');
    const [id, f] = frames.entries().next().value!;
    frames.delete(id);
    f((now += frameTime));
  }
}

const W = 800, H = 600;

/** Takes a stand-in of the test for the element whose `member` it has. */
const standsFor = <T,>(value: object, member: keyof T & string): value is T & object => member in value;

/** Tasks, each linked to the first one. */
const linked = (ids: number[], state: 'NEW' | 'DONE' = 'NEW'): GraphData => ({
  tasks: ids.map((id) => ({ id, title: `Task ${id}`, state })),
  tickets: [],
  taskEdges: ids.slice(1).map((id) => ({ kind: 'blocks', from: ids[0], to: id, weight: 0 })),
  ticketEdges: [],
});

/** A view of two linked tasks, at rest. */
function open(memory = createGraphMemory(), values: PanelValues = DEFAULT_VALUES, data: GraphData = linked([1, 2]), look: GraphLook = null) {
  const drawn: string[] = [], opened: BoardAddress[] = [], failures: unknown[] = [];
  const context = createContext(drawn);
  // As much of an element as the graph asks for.
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: W, clientHeight: H, width: 0, height: 0,
    classList: { add() {}, remove() {}, toggle() {} },
    getContext: () => context,
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    setPointerCapture() {},
  });
  const tip = { offsetWidth: 0, offsetHeight: 0, style: {} };
  assert.ok(standsFor<HTMLCanvasElement>(canvas, 'getContext') && standsFor<HTMLElement>(tip, 'style'));
  let about: string | null = null, said = '', rows: TaskRow[] = [];
  let arranged = false;
  const lit: (number | null)[] = [];
  const view = createGraphView({
    canvas,
    tip,
    data,
    memory,
    values,
    look,
    onRows: (next) => { rows = next; },
    onFocus: (taskId) => lit.push(taskId),
    onError: (error) => failures.push(error),
    onTip: (info) => { about = info?.number ?? null; said = info?.title ?? ''; },
    onCounts: () => {},
    onOpen: (address) => opened.push(address),
    onEmptyPress: () => {},
    onArranged: (is) => { arranged = is; },
  });
  observed();
  rest();

  let time = 0;
  const send = (type: string, fields: object = {}) => {
    const event = Object.assign(new Event(type, { cancelable: true }), { button: 0, pointerId: 1, pointerType: 'mouse', ...fields });
    Object.defineProperty(event, 'timeStamp', { value: (time += 10) });
    canvas.dispatchEvent(event);
  };
  const pointer = (type: string, [x, y]: number[], pointerId = 1, pointerType = 'mouse') =>
    send(type, { clientX: x, clientY: y, pointerId, pointerType });

  /** The middle of the circle of a task in the window, found as a reader does: by the tooltip under the mouse. */
  function find(number: string, atRest = true): number[] {
    const hits: number[][] = [];
    for (let y = 2; y < H; y += 4) for (let x = 2; x < W; x += 4) {
      pointer('pointermove', [x, y], 9);
      if (about === number) hits.push([x, y]);
    }
    send('pointerleave', { pointerId: 9 });
    if (atRest) rest();
    assert.ok(hits.length, `no circle of ${number}`);
    return [0, 1].map((i) => hits.reduce((sum, p) => sum + p[i], 0) / hits.length);
  }

  const wheel = (deltaY: number) => { send('wheel', { clientX: 100, clientY: 100, deltaY, deltaMode: 0, ctrlKey: false }); rest(); };
  const tap = (at: number[]) => { pointer('pointerdown', at, 1, 'touch'); pointer('pointerup', at, 1, 'touch'); send('touchend'); rest(); };
  const isNear = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 8;

  return { view, canvas, context, drawn, opened, failures, send, pointer, find, wheel, tap, isNear, tip: () => about, title: () => said, rows: () => rows, lit, arranged: () => arranged };
}

test('Fit shows everything again and places the names for the new scale', () => {
  const { view, drawn, wheel } = open();
  const fresh = drawn.slice();
  assert.equal(fresh.length, 2);
  wheel(-2000);
  assert.ok(drawn.join() !== fresh.join(), 'the wheel has moved no name');
  view.fit();
  rest();
  assert.deepStrictEqual(drawn, fresh);
  view.destroy();
});

test('a double tap on a circle opens it, one tap only picks it', () => {
  const { view, opened, find, tap, tip } = open();
  const at = find('#1');
  tap(at);
  assert.equal(tip(), '#1');
  assert.deepStrictEqual(opened, []);
  tap(at);
  assert.deepStrictEqual(opened, [{ kind: 'task', taskId: 1 }]);
  view.destroy();
});

test('a gesture that the browser breaks off lets the circle go', () => {
  for (const broken of ['pointercancel', 'lostpointercapture']) {
    const { view, pointer, find, isNear } = open();
    const at = find('#1'), to = [at[0] + 100, at[1] + 60];
    pointer('pointerdown', at, 1, 'touch');
    pointer('pointermove', to, 1, 'touch');
    pointer(broken, to, 1, 'touch');
    rest();
    const left = find('#1');
    pointer('pointermove', [20, 20], 1, 'touch');
    rest();
    assert.ok(isNear(find('#1'), left), 'the circle still follows the finger');
    view.destroy();
  }
});

test('a press that the browser breaks off is not the first tap of a pair', () => {
  for (const broken of ['pointercancel', 'lostpointercapture']) {
    const { view, opened, pointer, find, tap } = open();
    const at = find('#1');
    // Nothing that takes time between the three: only the break keeps the last one from completing a double tap.
    tap(at);
    pointer('pointerdown', at, 1, 'touch');
    pointer(broken, at, 1, 'touch');
    tap(at);
    assert.deepStrictEqual(opened, []);
    tap(at);
    assert.equal(opened.length, 1);
    view.destroy();
  }
});

test('a new size is drawn before the next frame', () => {
  const { view, canvas, drawn } = open();
  drawn.length = 0;
  canvas.clientWidth = 700;
  observed();
  assert.equal(drawn.length, 2);
  view.destroy();
});

test('new data with the same circles and links moves nothing, and the frames stop', () => {
  const { view, drawn, find, tip } = open();
  const before = find('#2'), names = drawn.slice();
  view.update(linked([1, 2], 'DONE'));
  rest();
  assert.deepStrictEqual(find('#2'), before);
  assert.deepStrictEqual(drawn, names);
  assert.equal(tip(), null);
  view.destroy();
});

test('a new linked task comes in, a task that is gone goes, and the hover follows', () => {
  const { view, pointer, find, tip, title } = open();
  const at = find('#2');
  pointer('pointermove', at, 9);
  const grown = linked([1, 2, 3]);
  grown.tasks[1].title = 'Renamed';
  view.update(grown);
  rest();
  assert.equal(tip(), '#2');
  assert.equal(title(), 'Renamed');
  find('#3');
  pointer('pointermove', find('#2'), 9);
  view.update(linked([1, 3]));
  rest();
  assert.equal(tip(), null);
  view.destroy();
});

test('new data does not break off a drag, and a drag of a task that is gone ends', () => {
  const { view, opened, pointer, find, isNear } = open();
  const at = find('#2'), to = [at[0] + 80, at[1] + 50], further = [to[0] + 40, to[1]];
  pointer('pointerdown', at);
  pointer('pointermove', to);
  view.update(linked([1, 2, 3]));
  pointer('pointermove', further);
  // Still held, so the forces go on and the graph does not come to rest.
  assert.ok(isNear(find('#2', false), further), 'the circle is not under the pointer');
  pointer('pointerup', further);
  rest();
  const held = find('#2');
  pointer('pointerdown', held);
  pointer('pointermove', to);
  view.update(linked([1, 3]));
  // The pointer is still down: the gesture has ended without it, or the forces would go on.
  rest();
  pointer('pointermove', at);
  pointer('pointerup', at);
  rest();
  assert.deepStrictEqual(opened, []);
  view.destroy();
});

test('a graph without links asks for no empty frames after a change on the board', () => {
  lessMotion = false;
  const { view } = open();
  lessMotion = true;
  // The last link goes: the circles fade out, which takes frames.
  view.update(linked([1]));
  rest();
  view.update(linked([1], 'DONE'));
  let count = 0;
  for (const [id, f] of frames) {
    frames.delete(id);
    f((now += 1000 / 60));
    assert.ok(++count < 3, 'empty frames go on');
  }
  view.destroy();
});

test('the next view shows the circles where the last one has left them', () => {
  const memory = createGraphMemory();
  const first = open(memory);
  const at = first.find('#2');
  first.pointer('pointerdown', at);
  first.pointer('pointermove', [at[0] - 90, at[1] + 70]);
  first.pointer('pointerup', [at[0] - 90, at[1] + 70]);
  rest();
  first.view.fit();
  rest();
  const left = [first.find('#1'), first.find('#2')];
  first.view.setMode('tickets');
  rest();
  first.view.setMode('tasks');
  rest();
  assert.deepStrictEqual([first.find('#1'), first.find('#2')], left);
  first.view.destroy();
  const second = open(memory);
  assert.deepStrictEqual([second.find('#1'), second.find('#2')], left);
  second.view.destroy();
});

test('a failure in a frame stops the graph and is told', () => {
  const { view, context, failures, wheel } = open();
  context.setTransform = () => { throw new Error('no canvas'); };
  wheel(-100);
  assert.equal(failures.length, 1);
  assert.equal(frames.size, 0);
  view.fit();
  assert.equal(frames.size, 0);
  view.destroy();
});

test('lifting one of the first two of three fingers moves nothing', () => {
  for (const lifted of [1, 2, 3]) {
    const { view, pointer, find, isNear } = open();
    const before = find('#1');
    const fingers = new Map([[1, [300, 300]], [2, [360, 300]], [3, [600, 500]]]);
    for (const [id, p] of fingers) pointer('pointerdown', p, id, 'touch');
    pointer('pointerup', fingers.get(lifted)!, lifted, 'touch');
    fingers.delete(lifted);
    for (const [id, p] of fingers) pointer('pointermove', p, id, 'touch');
    for (const [id, p] of fingers) pointer('pointerup', p, id, 'touch');
    rest();
    assert.ok(isNear(find('#1'), before), `finger ${lifted}: the picture has jumped`);
    view.destroy();
  }
});

test('a destroyed view asks for no frame and hears nothing', () => {
  const before = observers;
  const { view, send, pointer, find, tip, opened } = open();
  const at = find('#1');
  view.fit();
  assert.equal(frames.size, 1);
  view.destroy();
  assert.equal(frames.size, 0);
  assert.equal(observers, before);
  pointer('pointermove', at, 9);
  pointer('pointerdown', at);
  pointer('pointerup', at);
  send('dblclick');
  observed();
  view.fit();
  assert.equal(frames.size, 0);
  assert.equal(tip(), null);
  assert.deepStrictEqual(opened, []);
});

/** Three linked tasks and one without links. */
const withLonely = (): GraphData => ({ ...linked([1, 2, 3]), tasks: [1, 2, 3, 4].map((id) => ({ id, title: `Task ${id}`, state: 'NEW' })) });

test('a graph without links is opened without a single empty frame', () => {
  const lonely: GraphData = { ...linked([1]), tasks: [1, 2].map((id) => ({ id, title: `Task ${id}`, state: 'NEW' })) };
  const before = asked;
  lessMotion = false;
  const { view } = open(createGraphMemory(), DEFAULT_VALUES, lonely);
  lessMotion = true;
  assert.ok(asked - before < 5, `${asked - before} frames`);
  view.destroy();
});

test('the settings of the panels change what is shown and are told to the table', () => {
  const { view, rows } = open(createGraphMemory(), DEFAULT_VALUES, withLonely());
  const shown = () => rows().filter((row) => row.on).map((row) => row.id);
  assert.deepStrictEqual(shown(), [1, 2, 3]);
  view.setValues({ ...DEFAULT_VALUES, alone: true });
  rest();
  assert.deepStrictEqual(shown(), [1, 2, 3, 4]);
  view.destroy();
});

test('with less motion the forces wait for the slider to stop, the search does not wait', () => {
  const { view, find, drawn } = open();
  const before = find('#2');
  view.setValues({ ...DEFAULT_VALUES, length: 120 });
  pass(200);
  view.setValues({ ...DEFAULT_VALUES, length: 200 });
  rest();
  pass(200);
  rest();
  assert.deepStrictEqual(find('#2'), before);
  drawn.length = 0;
  pass(200);
  rest();
  assert.ok(Math.hypot(find('#2')[0] - before[0], find('#2')[1] - before[1]) > 20, 'the slider has moved nothing');
  view.destroy();
});

test('a slider that has just moved counts when the graph is closed', () => {
  const memory = createGraphMemory();
  const first = open(memory);
  const values = { ...DEFAULT_VALUES, length: 200 };
  first.view.setValues(values);
  first.view.destroy();
  const kept = memory.layouts.get('tasks')!;
  const [a, b] = [...kept.places.values()];
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 150, 'the places are those of the former length');
});

test('a task pointed at from the table is lit, and looking at it brings it to the middle of the given height', () => {
  const { view, find, tip, lit, pointer } = open();
  view.point(2);
  rest();
  assert.equal(lit.at(-1), 2);
  assert.equal(tip(), null);
  view.lookAt(2, 200);
  rest();
  const at = find('#2');
  assert.ok(Math.hypot(at[0] - W / 2, at[1] - 100) < 8, `at ${at}`);
  pointer('pointermove', at);
  assert.equal(lit.at(-1), 2);
  view.destroy();
});

test('the table takes away only its own light: a tap or the mouse on the canvas takes it over', () => {
  const cases = [
    { by: 'a tap on the pointed circle', number: '#2', act: (v: ReturnType<typeof open>, at: number[]) => v.tap(at) },
    { by: 'a tap on another circle', number: '#1', act: (v: ReturnType<typeof open>, at: number[]) => v.tap(at) },
    { by: 'the mouse over the pointed circle', number: '#2', act: (v: ReturnType<typeof open>, at: number[]) => { v.pointer('pointermove', at); rest(); } },
  ];
  for (const { by, number, act } of cases) {
    const opened = open();
    const at = opened.find(number);
    opened.view.point(2);
    rest();
    act(opened, at);
    opened.view.point(null);
    rest();
    assert.equal(opened.tip(), number, by);
    assert.notStrictEqual(opened.lit.at(-1), null, by);
    opened.view.destroy();
  }
});

test('the pointer goes from a circle right to a row: the light of the row stays; from a circle to nowhere it goes', () => {
  for (const [row, stays] of [[2, 2], [1, 1], [null, null]] as const) {
    const { view, find, pointer, send, lit } = open();
    pointer('pointermove', find('#2'));
    // React tells the row of the pointer at `pointerout`, so before the canvas hears `pointerleave`.
    if (row !== null) view.point(row);
    send('pointerleave');
    rest();
    assert.equal(lit.at(-1), stays);
    view.destroy();
  }
});

test('the light of the table goes with it, also after new data of the board', () => {
  const { view, lit } = open();
  view.point(2);
  view.update(linked([1, 2], 'DONE'));
  rest();
  view.point(null);
  assert.equal(lit.at(-1), null);
  view.destroy();
});

/**
 * A memory in which the nodes of `data` stand at `places`, by their names, and the camera that will show them as snowmen:
 * a graph with such a memory opens with the figures there, at rest.
 */
function standing(data: GraphData, options: Partial<GraphOptions>, places: Record<string, [number, number]>) {
  const graph = createGraph(data, options);
  for (const n of graph.liveNodes) [n.x, n.y] = places[n.kind === 'task' ? `#${n.id}` : n.id];
  const cam = frameOf(graph.liveNodes, { x: 0, y: 0, w: W, h: H }, false, (n) => figureOf(n.kind, n.rTo, 'snow'))!;
  const memory = createGraphMemory();
  memory.layouts.set(graph.options.mode, layoutOf(graph));
  return { memory, inWindow: (x: number, y: number) => [x * cam.k + cam.x, y * cam.k + cam.y] };
}

test('where two snowmen overlap, the pointer and the finger take the one that is drawn on top', () => {
  const data = linked([1, 2]);
  for (const [query, on] of [['', '#2'], ['Task 1', '#1'], ['Task 2', '#2']]) {
    const { memory, inWindow } = standing(data, {}, { '#1': [0, 0], '#2': [0, 6] });
    const { view, pointer, tap, tip } = open(memory, { ...DEFAULT_VALUES, query }, data, 'snow');
    // Both figures hold the place of the node of the upper one: its own body and the head of the lower one.
    const shared = inWindow(0, 0);
    pointer('pointermove', shared);
    assert.equal(tip(), on, `mouse, search '${query}'`);
    pointer('pointermove', [2, 2]);
    rest();
    tap(shared);
    assert.equal(tip(), on, `finger, search '${query}'`);
    view.destroy();
  }
});

test('a dot of a ticket on a snowman is caught with a miss of a few pixels, as beside it', () => {
  const data: GraphData = { ...linked([1]), tickets: [{ id: 'T1', taskId: 1, role: 'CODER', title: 'Ticket', state: 'DONE' }] };
  const { memory, inWindow } = standing(data, { mode: 'tickets', alone: true }, { '#1': [0, 0], T1: [0, 0] });
  const { view, pointer, tip } = open(memory, { ...DEFAULT_VALUES, alone: true }, data, 'snow');
  view.setMode('tickets');
  rest();
  const [x, y] = inWindow(0, 0);
  // The dot has a radius of under 6 px; 8 px from its middle is a miss of a few pixels, 16 px is past the reach.
  for (const [aside, on] of [[0, 'T1'], [8, 'T1'], [16, '#1']] as const) {
    pointer('pointermove', [x + aside, y]);
    assert.equal(tip(), on, `${aside} px aside`);
  }
  view.destroy();
});

test('a dot of a ticket near the middle of a snowman does not take a press that is nearer to the task', () => {
  const data: GraphData = { ...linked([1]), tickets: [{ id: 'T1', taskId: 1, role: 'CODER', title: 'Ticket', state: 'DONE' }] };
  const { memory, inWindow } = standing(data, { mode: 'tickets', alone: true }, { '#1': [0, 0], T1: [12, 0] });
  const { view, pointer, tap, tip } = open(memory, { ...DEFAULT_VALUES, alone: true }, data, 'snow');
  view.setMode('tickets');
  rest();
  const [x, y] = inWindow(0, 0), apart = inWindow(12, 0)[0] - x;
  // The middle of the snowman is a miss of the dot that is within reach of a mouse, and so of a finger.
  tap([x, y]);
  assert.equal(tip(), '#1', 'finger in the middle of the snowman');
  // The share of the way from the node of the task to the dot.
  for (const [share, on] of [[0, '#1'], [.4, '#1'], [.6, 'T1'], [1, 'T1'], [1.4, 'T1']] as const) {
    pointer('pointermove', [x + share * apart, y]);
    assert.equal(tip(), on, `mouse at ${share} of the way to the dot`);
  }
  view.destroy();
});

test('the layout of a graph just opened does not depend on how often the frames come', () => {
  lessMotion = false;
  // One step of the forces in a frame, two, and three or four.
  const [often, seldom, rarely] = [60, 30, 15].map((perSecond) => {
    frameTime = 1000 / perSecond;
    const memory = createGraphMemory();
    open(memory).view.destroy();
    return memory.layouts.get('tasks');
  });
  frameTime = 1000 / 60;
  lessMotion = true;
  assert.ok(often);
  assert.deepStrictEqual(seldom, often);
  assert.deepStrictEqual(rarely, often);
});

test('the circles go to the columns and back to where they stood, and the next opening shows the same view', () => {
  const memory = createGraphMemory(), columns: PanelValues = { ...DEFAULT_VALUES, view: 'kanban' };
  const { view, find, isNear, failures } = open(memory);
  const stood = find('#2');
  view.setValues(columns); rest();
  const column = find('#2');
  assert.ok(!isNear(column, stood));
  view.setValues(DEFAULT_VALUES); rest();
  assert.deepStrictEqual(find('#2'), stood);
  view.setValues(columns); rest();
  view.destroy();
  const next = open(memory, columns);
  assert.ok(isNear(next.find('#2'), column));
  next.view.setValues(DEFAULT_VALUES); rest();
  assert.deepStrictEqual(next.find('#2'), stood);
  assert.deepStrictEqual([...failures, ...next.failures], []);
  next.view.destroy();
});

test('a circle put elsewhere in its tile stays there, also after new data, until Reset', () => {
  const { view, find, isNear, pointer, arranged, failures } = open(createGraphMemory(), { ...DEFAULT_VALUES, view: 'tiles' });
  const from = find('#2'), to = [from[0], from[1] + 60];
  assert.equal(arranged(), false);
  pointer('pointerdown', from); pointer('pointermove', to); pointer('pointerup', to); rest();
  assert.ok(isNear(find('#2'), to));
  assert.equal(arranged(), true);
  view.update(linked([1, 2, 3])); rest();
  assert.ok(isNear(find('#2'), to));
  view.reset(); rest();
  assert.ok(!isNear(find('#2'), to));
  assert.equal(arranged(), false);
  assert.deepStrictEqual(failures, []);
  view.destroy();
});

/** Runs so many frames, or fewer when no more are asked for. */
function pace(count: number) {
  for (let i = 0; i < count && frames.size; i++) {
    const [id, f] = frames.entries().next().value!;
    frames.delete(id);
    f((now += 1000 / 60));
  }
}

test('a way back to `graph` broken off for another view takes the circles into its regions', () => {
  // Three linked tasks and one without links, each in a state of its own.
  const states = ['NEW', 'IN_PROGRESS', 'DONE', 'BLOCKED'] as const;
  const mixed: GraphData = { ...linked([1, 2, 3]), tasks: states.map((state, i) => ({ id: i + 1, title: `Task ${i + 1}`, state })) };
  for (const shown of ['kanban', 'tiles'] as const) {
    for (const alone of [false, true]) {
      const values: PanelValues = { ...DEFAULT_VALUES, alone };
      lessMotion = false;
      const { view, find, failures } = open(createGraphMemory(), values, mixed);
      lessMotion = true;
      const numbers = alone ? ['#1', '#2', '#3', '#4'] : ['#1', '#2', '#3'];
      view.setValues({ ...values, view: shown }); rest();
      const stood = numbers.map((n) => find(n));
      view.setValues(values); pace(10);
      view.setValues({ ...values, view: shown }); rest();
      for (const [i, n] of numbers.entries()) {
        const at = find(n);
        assert.ok(Math.hypot(at[0] - stood[i][0], at[1] - stood[i][1]) < 25, `${shown}, alone ${alone}: ${n} at ${at}, was ${stood[i]}`);
      }
      assert.deepStrictEqual(failures, []);
      view.destroy();
    }
  }
});

test('the flights to the regions and the way back end however often the frames come', () => {
  for (const perSecond of [60, 30, 15]) {
    for (const shown of ['kanban', 'tiles'] as const) {
      lessMotion = false;
      const { view, find, isNear, failures } = open();
      lessMotion = true;
      const stood = find('#2');
      frameTime = 1000 / perSecond;
      view.setValues({ ...DEFAULT_VALUES, view: shown }); rest();
      assert.ok(!isNear(find('#2'), stood), `${perSecond} frames a second: not in ${shown}`);
      view.setValues(DEFAULT_VALUES); rest();
      assert.deepStrictEqual(find('#2'), stood, `${perSecond} frames a second: the way back from ${shown}`);
      assert.deepStrictEqual(failures, []);
      view.destroy();
      frameTime = 1000 / 60;
    }
  }
});

test('a snowman on its way is caught where it is drawn, leans as long as it goes, and then the frames stop', () => {
  const apart: GraphData = { ...linked([1, 2]), tasks: [{ id: 1, title: 'Task 1', state: 'NEW' }, { id: 2, title: 'Task 2', state: 'CANCELLED' }] };
  for (const [look, less] of [['snow', false], ['warm', false], [null, false], ['snow', true]] as const) {
    lessMotion = less;
    const { view, context, pointer, tip, failures } = open(createGraphMemory(), DEFAULT_VALUES, apart, look);
    lessMotion = true;
    let node = [0, 0], move: number[] | null = null, poses = 0, count = 0;
    /** The head of the last drawn snowman that is in a pose: its middle in the window and its radius. */
    let head: number[] = [];
    context.translate = (x: number, y: number) => { node = [x, y]; };
    // Only a pose turns the canvas like this: for the shadow, and then for the body with its picture.
    context.transform = (...turn: number[]) => { poses++; move = turn; };
    context.restore = () => { move = null; };
    context.drawImage = (_: unknown, _x: number, _y: number, size: number) => {
      if (!move) return;
      const [, , c, d, e, f] = move, up = (HEAD.y - SNOWMAN_NODE) * size / 100;
      head = [node[0] + c * up + e, node[1] + d * up + f, HEAD.r * size / 100];
    };
    view.setValues({ ...DEFAULT_VALUES, view: 'kanban' });
    // More frames than ticks, so that the picture is between two ticks.
    for (; frames.size; count++) {
      assert.ok(count < 3000, 'the graph does not come to rest');
      const [id, f] = frames.entries().next().value!;
      frames.delete(id);
      head = []; poses = less || !look ? poses : 0;
      f((now += 1000 / 144));
      if (!head.length) continue;
      // Just past the cheeks, within the reach of the mouse.
      const [x, y, r] = head;
      for (const aside of [-r - 3, r + 3]) {
        pointer('pointermove', [x + aside, y]);
        assert.notStrictEqual(tip(), null, `frame ${count}: nobody at ${x + aside}, ${y}`);
      }
      pointer('pointermove', [2, 2]);
    }
    // The last frame draws them standing; circles and less motion know no poses at all.
    assert.equal(poses, 0, `${look}, less motion ${less}`);
    assert.deepStrictEqual(failures, []);
    view.destroy();
  }
});

test('a snowman moved by hand within its column does not run, however often the frames come', () => {
  // At 144 frames a second a step of the forces falls into 4 frames of 10: the release is tried at different moments.
  for (const perSecond of [144, 60]) for (const frameCount of [20, 21, 22]) {
    lessMotion = false;
    const { view, context, pointer, find, failures } = open(createGraphMemory(), { ...DEFAULT_VALUES, view: 'kanban' }, linked([1, 2]), 'snow');
    frameTime = 1000 / perSecond;
    const from = find('#2'), to = [from[0] + 12, from[1] + 40];
    let poses = 0;
    // Only a pose turns the canvas like this.
    context.transform = () => { poses++; };
    pointer('pointerdown', from); pointer('pointermove', to);
    // The frames go on while it is held, so the one after the release comes too soon for a step of the forces.
    for (let i = 0; i < frameCount; i++) {
      const [id, f] = frames.entries().next().value!;
      frames.delete(id);
      f((now += frameTime));
    }
    pointer('pointerup', to);
    rest();
    frameTime = 1000 / 60;
    lessMotion = true;
    assert.equal(poses, 0, `${perSecond} frames a second, let go after ${frameCount} frames`);
    assert.deepStrictEqual(failures, []);
    view.destroy();
  }
});

test('a snowman hidden in the middle of a flight comes back standing', () => {
  const linkedThree = withLonely();
  // The third task has lost its link: the graph of links hides it.
  const lost: GraphData = { ...linkedThree, taskEdges: linkedThree.taskEdges.slice(0, 1) };
  const values = (view: PanelValues['view'], alone = false): PanelValues => ({ ...DEFAULT_VALUES, view, alone });
  type View = ReturnType<typeof open>['view'];
  /** A few frames only: everybody is still on the way. */
  const some = () => {
    for (let i = 0; i < 4; i++) {
      const [id, f] = frames.entries().next().value!;
      frames.delete(id);
      f((now += 1000 / 60));
    }
  };
  const to = (view: View, next: PanelValues) => { view.setValues(next); some(); };
  const paths: [string, PanelValues, (view: View) => void, (view: View) => void][] = [
    ['from the columns', values('kanban'), (v) => to(v, values('graph')), (v) => v.setValues(values('graph', true))],
    ['from the columns through the tiles', values('kanban'), (v) => { to(v, values('tiles')); to(v, values('graph')); }, (v) => v.setValues(values('graph', true))],
    ['hidden on the way back', values('graph', true), (v) => { v.setValues(values('kanban', true)); rest(); to(v, values('graph', true)); to(v, values('graph')); }, (v) => v.setValues(values('graph', true))],
    ['shown again before it has faded', values('kanban'), (v) => to(v, values('graph')), (v) => { rest(); to(v, values('graph', true)); to(v, values('graph')); v.setValues(values('graph', true)); }],
    ['hidden by new data on the way', values('kanban'), (v) => { to(v, values('tiles')); v.update(lost); v.setValues(values('graph')); some(); }, (v) => v.update(linkedThree)],
  ];
  const running: string[] = [];
  for (const look of ['snow', null] as const) for (const [name, first, hide, show] of paths) {
    lessMotion = false;
    const { view, context, failures } = open(createGraphMemory(), first, linkedThree, look);
    hide(view);
    rest();
    let poses = 0;
    // Only a pose turns the canvas like this.
    context.transform = () => { poses++; };
    show(view);
    rest();
    lessMotion = true;
    if (poses) running.push(`${name}, ${look}`);
    assert.deepStrictEqual(failures, []);
    view.destroy();
  }
  assert.deepStrictEqual(running, []);
});
