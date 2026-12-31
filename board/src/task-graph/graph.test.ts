import assert from 'node:assert/strict';
import test from 'node:test';
import type { BoardAddress } from '../boardAddress.ts';
import { createGraphView } from './graph.ts';

// The window of the browser, as much of it as the graph asks for. Less motion, so a frame puts everything at its goal.
const frames = new Map<number, (now: number) => void>();
let asked = 0, now = 0, observers = 0;
let observed = () => {};

/** A 2d context that draws nothing and notes where the pictures of the names, those with outlined text, are put. */
function createContext(drawn: string[], canvas: { isName?: boolean } = {}) {
  const own: Record<string | symbol, unknown> = {
    measureText: (text: string) => ({ width: text.length * 6 }),
    createRadialGradient: () => ({ addColorStop() {} }),
    strokeText: () => { canvas.isName = true; },
    drawImage: (picture: { isName?: boolean }, ...box: number[]) => { if (picture.isName) drawn.push(box.map((v) => v.toFixed(1)).join(' ')); },
    clearRect: () => { drawn.length = 0; },
    fillRect: () => { drawn.length = 0; },
  };
  return new Proxy(own, { get: (o, key) => (key in o ? o[key] : () => {}), set: () => true });
}

Object.assign(globalThis, {
  window: Object.assign(new EventTarget(), {
    devicePixelRatio: 1,
    matchMedia: () => Object.assign(new EventTarget(), { matches: true }),
    requestAnimationFrame: (f: (now: number) => void) => { frames.set(++asked, f); return asked; },
    cancelAnimationFrame: (id: number) => { frames.delete(id); },
  }),
  Path2D: class {},
  document: { createElement: () => { const canvas: { isName?: boolean; getContext: () => object } = { getContext: () => createContext([], canvas) }; return canvas; } },
  ResizeObserver: class {
    constructor(f: () => void) { observed = f; }
    observe() { observers++; }
    disconnect() { observers--; }
  },
});

/** Runs the frames until no more are asked for. */
function rest() {
  for (let i = 0; frames.size; i++) {
    assert.ok(i < 2000, 'the graph does not come to rest');
    const [id, f] = frames.entries().next().value!;
    frames.delete(id);
    f((now += 1000 / 60));
  }
}

const W = 800, H = 600;

/** Takes a stand-in of the test for the element whose `member` it has. */
const standsFor = <T,>(value: object, member: keyof T & string): value is T & object => member in value;

/** A view of two linked tasks, at rest. */
function open() {
  const drawn: string[] = [], opened: BoardAddress[] = [];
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
  let about: string | null = null;
  const view = createGraphView({
    canvas,
    tip,
    data: {
      tasks: [1, 2].map((id) => ({ id, title: `Task ${id}`, state: 'NEW' })),
      tickets: [],
      taskEdges: [{ kind: 'blocks', from: 1, to: 2, weight: 0 }],
      ticketEdges: [],
    },
    onTip: (info) => { about = info?.number ?? null; },
    onCounts: () => {},
    onOpen: (address) => opened.push(address),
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
  function find(number: string): number[] {
    const hits: number[][] = [];
    for (let y = 2; y < H; y += 4) for (let x = 2; x < W; x += 4) {
      pointer('pointermove', [x, y], 9);
      if (about === number) hits.push([x, y]);
    }
    send('pointerleave', { pointerId: 9 });
    rest();
    assert.ok(hits.length, `no circle of ${number}`);
    return [0, 1].map((i) => hits.reduce((sum, p) => sum + p[i], 0) / hits.length);
  }

  const wheel = (deltaY: number) => { send('wheel', { clientX: 100, clientY: 100, deltaY, deltaMode: 0, ctrlKey: false }); rest(); };
  const tap = (at: number[]) => { pointer('pointerdown', at, 1, 'touch'); pointer('pointerup', at, 1, 'touch'); send('touchend'); rest(); };
  const isNear = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 8;

  return { view, drawn, opened, send, pointer, find, wheel, tap, isNear, tip: () => about };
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

test('a gesture that the browser breaks off lets the circle go and is no tap', () => {
  for (const broken of ['pointercancel', 'lostpointercapture']) {
    const { view, opened, pointer, find, tap, isNear } = open();
    const at = find('#1'), to = [at[0] + 100, at[1] + 60];
    tap(at);
    pointer('pointerdown', at, 1, 'touch');
    pointer('pointermove', to, 1, 'touch');
    pointer(broken, to, 1, 'touch');
    rest();
    const left = find('#1');
    pointer('pointermove', [20, 20], 1, 'touch');
    rest();
    assert.ok(isNear(find('#1'), left), 'the circle still follows the finger');
    tap(left);
    assert.deepStrictEqual(opened, []);
    view.destroy();
  }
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
