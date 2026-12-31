import assert from 'node:assert/strict';
import test from 'node:test';
import { createPanelMemory, DEFAULT_VALUES, foundLine, scrollToRow, tableOf, togglePanel, type TaskRow } from './panels.ts';

const row = (id: number, links: number, over: Partial<TaskRow> = {}): TaskRow => ({ id, title: `Task ${id}`, state: 'NEW', links, on: true, tickets: [], ...over });

const rows = [row(3, 1), row(1, 1), row(2, 4, { tickets: [{ id: 'T0042', title: 'Paint the fence' }] }), row(4, 0, { on: false })];

test('the table has the shown tasks with the words, the ones with more links first', () => {
  const cases = [
    { query: '', mode: 'tasks', found: [2, 1, 3], hidden: 0 },
    { query: ' task ', mode: 'tasks', found: [2, 1, 3], hidden: 1 },
    { query: '#1', mode: 'tasks', found: [1], hidden: 0 },
    { query: '#4', mode: 'tasks', found: [], hidden: 1 },
    { query: 'fence', mode: 'tasks', found: [], hidden: 0 },
    { query: 'FENCE', mode: 'tickets', found: [2], hidden: 0 },
    { query: 't0042', mode: 'tickets', found: [2], hidden: 0 },
  ] as const;
  for (const { query, mode, found, hidden } of cases) {
    const table = tableOf(rows, query, mode);
    assert.deepStrictEqual([table.found.map((r) => r.id), table.hidden], [found, hidden], `${mode} "${query}"`);
  }
});

test('the line under the search says what is found and what is hidden', () => {
  assert.equal(foundLine(0, 0), '0 tasks found');
  assert.equal(foundLine(1, 1), '1 task found, 1 more without links is hidden');
  assert.equal(foundLine(2, 3), '2 tasks found, 3 more without links are hidden');
});

test('the memory of the panels keeps what was written last', () => {
  const memory = createPanelMemory();
  assert.deepStrictEqual(memory.read(), DEFAULT_VALUES);
  const values = { ...DEFAULT_VALUES, query: 'x', repulsion: 2 };
  memory.write(values);
  assert.deepStrictEqual(memory.read(), values);
});

test('a row out of sight is scrolled just into it, under the head of the table', () => {
  const list = { scrollTop: 100, clientHeight: 200 };
  const cases = [
    { where: 'under the head', top: 110, to: 80 },
    { where: 'above', top: 40, to: 10 },
    { where: 'below', top: 280, to: 120 },
    { where: 'in sight', top: 150, to: 100 },
  ];
  for (const { where, top, to } of cases) assert.equal(scrollToRow({ top, height: 40 }, list, 30), to, where);
});

test('a small window has one panel open, a wide one leaves the other alone', () => {
  const open = { settings: true, tasks: false };
  assert.deepStrictEqual(togglePanel(open, 'tasks', true, true), { settings: false, tasks: true });
  assert.deepStrictEqual(togglePanel(open, 'tasks', true, false), { settings: true, tasks: true });
  assert.deepStrictEqual(togglePanel(open, 'settings', false, true), { settings: false, tasks: false });
});
