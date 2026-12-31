import assert from 'node:assert/strict';
import test from 'node:test';
import { figureOf } from './figure.ts';
import { createGraph } from './forces.ts';
import { labelBox, labelPicture, placeLabels, type LabelSurface, type SizeOfLabel } from './labels.ts';
import { BLEND_COLORS, ROLE_COLORS } from './roles.ts';

const sizeOf: SizeOfLabel = (_, short) => (short ? { w: 30, h: 20 } : { w: 120, h: 35 });

test('names cover neither each other nor circles', () => {
  const ids = [1, 2, 3, 4, 5, 6];
  const graph = createGraph({ tasks: ids.map((id) => ({ id, title: 'Task', state: 'NEW' })), tickets: [], taskEdges: [], ticketEdges: [] }, { alone: true });
  graph.tasks.forEach((t, i) => { t.sx = 300 + 50 * i; t.sy = 300; });
  placeLabels(graph, { cam: { x: 0, y: 0, k: 1 }, width: 1000, height: 600, view: { x: 0, y: 0, w: 1000, h: 600 }, look: null }, sizeOf);
  const names = graph.tasks.filter((t) => t.labelTo > 0).map((t) => labelBox(t, t.side, figureOf(t.kind, t.rTo, null), sizeOf));
  const circles = graph.tasks.map((t) => [t.sx - t.rTo, t.sy - t.rTo, 2 * t.rTo, 2 * t.rTo]);
  assert.ok(names.length >= 4);
  const cross = ([x, y, w, h]: number[], [a, b, c, d]: number[]) => x < a + c && a < x + w && y < b + d && b < y + h;
  names.forEach((name, i) => {
    assert.ok(!names.slice(i + 1).some((other) => cross(name, other)));
    assert.ok(!circles.some((circle) => cross(name, circle)));
  });
});

const standsFor = <T>(value: object, part: string): value is T & object => part in value;

test('the number of a ticket has the colour of its dot, also after a change of the colouring', () => {
  const graph = createGraph({
    tasks: [{ id: 1, title: 'Task', state: 'NEW' }],
    tickets: [{ id: 'T1', taskId: 1, role: 'REVIEWER', title: 'Ticket', state: 'NEW' }],
    taskEdges: [], ticketEdges: [],
  }, { mode: 'tickets', alone: true });
  const inks: string[] = [];
  const context = {
    fillStyle: '', scale() {}, strokeText() {}, measureText: (text: string) => ({ width: text.length * 6 }),
    fillText(text: string) { if (text === 'T1') inks.push(this.fillStyle); },
  };
  const canvas = { getContext: () => context };
  assert.ok(standsFor<HTMLCanvasElement>(canvas, 'getContext'));
  const surface: LabelSurface = { dpr: 1, color: 'role', field: null, labels: new WeakMap(), createCanvas: () => canvas };
  for (const color of ['role', 'blend', 'state'] as const) {
    surface.color = color;
    labelPicture(surface, graph.tickets[0], false);
  }
  assert.deepStrictEqual(inks, [ROLE_COLORS.REVIEWER, BLEND_COLORS.REVIEWER, ROLE_COLORS.REVIEWER]);
});

test('the name of a snowman stands clear of its whole figure, above its head too', () => {
  const graph = createGraph({ tasks: [{ id: 1, title: 'Task', state: 'NEW' }], tickets: [], taskEdges: [], ticketEdges: [] }, { alone: true });
  const [task] = graph.tasks;
  task.sx = 300; task.sy = 300;
  const figure = figureOf('task', task.rTo, 'snow', .5);
  assert.equal(labelBox(task, 1, figure, sizeOf)[1], 300 - figure.top - 2 - 35);
  task.side = 1;
  placeLabels(graph, { cam: { x: 0, y: 0, k: 1 }, width: 1000, height: 600, view: { x: 0, y: 0, w: 1000, h: 600 }, look: 'snow' }, sizeOf);
  assert.deepStrictEqual([task.side, task.labelTo], [1, 1]);
});

test('the name of a snowman is put clear of its shadow: above, at a side, below only at last', () => {
  const graph = createGraph({ tasks: [{ id: 1, title: 'Task', state: 'NEW' }], tickets: [], taskEdges: [], ticketEdges: [] }, { alone: true });
  const [task] = graph.tasks;
  const sideAt = (look: 'snow' | null, x: number, y: number, side = 0, labelA = 0) => {
    Object.assign(task, { sx: x, sy: y, side, labelA });
    placeLabels(graph, { cam: { x: 0, y: 0, k: 1 }, width: 1000, height: 600, view: { x: 0, y: 0, w: 1000, h: 600 }, look }, sizeOf);
    return task.side;
  };
  assert.equal(sideAt(null, 300, 300), 0);
  assert.equal(sideAt('snow', 300, 300), 1);
  // By the right edge of the window there is room only at the left, by the left one only above and at the right.
  assert.equal(sideAt('snow', 990, 300), 3);
  assert.equal(sideAt('snow', 300, 300, 2, 1), 2);
  // A name that is shown on the shadow leaves it: it fades out there and comes in above.
  sideAt('snow', 300, 300, 0, 1);
  assert.equal(task.next?.side, 1);
});
