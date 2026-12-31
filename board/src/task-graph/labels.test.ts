import assert from 'node:assert/strict';
import test from 'node:test';
import { createGraph } from './forces.ts';
import { labelBox, placeLabels, type SizeOfLabel } from './labels.ts';

const sizeOf: SizeOfLabel = (_, short) => (short ? { w: 30, h: 20 } : { w: 120, h: 35 });

test('names cover neither each other nor circles', () => {
  const ids = [1, 2, 3, 4, 5, 6];
  const graph = createGraph({ tasks: ids.map((id) => ({ id, title: 'Task', state: 'NEW' })), tickets: [], taskEdges: [], ticketEdges: [] }, { alone: true });
  graph.tasks.forEach((t, i) => { t.sx = 300 + 50 * i; t.sy = 300; });
  placeLabels(graph, { k: 1, width: 1000, height: 600, view: { x: 0, y: 0, w: 1000, h: 600 } }, sizeOf);
  const names = graph.tasks.filter((t) => t.labelTo > 0).map((t) => labelBox(t, t.side, t.rTo, sizeOf));
  const circles = graph.tasks.map((t) => [t.sx - t.rTo, t.sy - t.rTo, 2 * t.rTo, 2 * t.rTo]);
  assert.ok(names.length >= 4);
  const cross = ([x, y, w, h]: number[], [a, b, c, d]: number[]) => x < a + c && a < x + w && y < b + d && b < y + h;
  names.forEach((name, i) => {
    assert.ok(!names.slice(i + 1).some((other) => cross(name, other)));
    assert.ok(!circles.some((circle) => cross(name, circle)));
  });
});
