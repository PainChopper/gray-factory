import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { BoardSnapshot, BoardTask, BoardTicket } from '../model';
import { DAY, HOUR, NOW, ago, task, ticket } from '../sample';
import { TaskLanes } from './TaskLanes';

interface LanesExpandStoryProps {
  tasks: BoardTask[];
}

const SAMPLE_TICKETS_BY_TASK: Record<number, BoardTicket[]> = {
  1: [
    ticket({ ticketId: 'T0091', taskId: 1, role: 'CODER', state: 'IN_PROGRESS' }),
    ticket({ ticketId: 'T0090', taskId: 1, role: 'ANALYST', state: 'DONE' }),
  ],
  2: [
    ticket({ ticketId: 'T0096', taskId: 2, role: 'CODER', state: 'IN_PROGRESS' }),
    ticket({ ticketId: 'T0095', taskId: 2, role: 'ANALYST', state: 'DONE' }),
    ticket({ ticketId: 'T0094', taskId: 2, role: 'TESTER', state: 'NEW' }),
  ],
};

function ticketsForTask(taskId: number): BoardTicket[] {
  return SAMPLE_TICKETS_BY_TASK[taskId] ?? [ticket({ ticketId: `T${String(900 + taskId).padStart(4, '0')}`, taskId, state: 'DONE' })];
}

function LanesExpandBoard({ tasks }: LanesExpandStoryProps) {
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const snapshot: BoardSnapshot = { databasePath: '', generatedAt: NOW, tasks, tickets: [], ticketsByTask: {}, links: [], taskLinks: [] };

  return (
    <div style={{ padding: '24px 28px' }}>
      <h2 className="h">Tasks by state</h2>
      <TaskLanes snapshot={snapshot} ticketsOf={ticketsForTask} blockersOf={() => []} selectedTaskId={selectedTaskId} onSelect={setSelectedTaskId} moves={0} />
    </div>
  );
}

const widenDone = (canvas: HTMLElement, share: '50%' | '80%') =>
  canvas.querySelector<HTMLButtonElement>(`button[aria-label="Expand column to ${share} width (DONE)"]`)!.click();

const LOADGEN_TASKS: BoardTask[] = [
  task({ id: 1, externalId: 'GF-41', title: 'Live telemetry ingestion pipeline', state: 'IN_PROGRESS', updatedAt: ago(2 * HOUR) }),
  task({ id: 2, externalId: 'GF-42', title: 'Owner board column expand controls', state: 'IN_PROGRESS', updatedAt: ago(25) }),
  ...Array.from({ length: 24 }, (_, idx) =>
    task({
      id: 100 + idx,
      externalId: idx % 3 === 0 ? `LG-${idx + 1}` : null,
      title: `Completed loadgen job #${idx + 1}`,
      state: 'DONE',
      updatedAt: ago((24 - idx) * 45 + (idx < 8 ? 2 * DAY : 0)),
    }),
  ),
];

const MULTI_LANE_TASKS: BoardTask[] = [
  task({ id: 11, externalId: 'GF-51', title: 'Queue backpressure metrics', state: 'NEW', updatedAt: ago(30) }),
  task({ id: 12, externalId: 'GF-52', title: 'SQLite WAL checkpoint tuning', state: 'NEW', updatedAt: ago(5 * DAY) }),
  task({ id: 1, externalId: 'GF-41', title: 'Live telemetry ingestion pipeline', state: 'IN_PROGRESS', updatedAt: ago(2 * HOUR) }),
  task({ id: 2, externalId: 'GF-42', title: 'Owner board column expand controls', state: 'IN_PROGRESS', updatedAt: ago(25) }),
  task({ id: 3, externalId: 'GF-43', title: 'Ticket graph layout polish', state: 'IN_PROGRESS', updatedAt: ago(3 * DAY) }),
  task({ id: 21, externalId: 'GF-55', title: 'Verify snapshot export', state: 'IN_REVIEW', updatedAt: ago(12 * HOUR) }),
  ...Array.from({ length: 20 }, (_, idx) =>
    task({
      id: 200 + idx,
      externalId: null,
      title: `Finished batch task #${idx + 1}`,
      state: 'DONE',
      updatedAt: ago((20 - idx) * HOUR),
    }),
  ),
];

const meta = {
  title: 'Board/TaskLanesExpand',
  component: LanesExpandBoard,
  parameters: { layout: 'fullscreen' },
  args: { tasks: LOADGEN_TASKS },
} satisfies Meta<typeof LanesExpandBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 7 lanes (5 empty, 1 with 2 tasks, DONE with 24 tasks): click 50% or 80% on any column header. */
export const LoadgenInteractive: Story = {};

/** DONE expanded to 50%: empty lanes collapse, IN_PROGRESS stays wide and readable, DONE uses multi-column grid. */
export const DoneExpanded50: Story = {
  play: ({ canvasElement }) => widenDone(canvasElement, '50%'),
};

/** DONE expanded to 80%: empty lanes compress to ~48px strips with icon and 0, DONE spreads across the row. */
export const DoneExpanded80: Story = {
  play: ({ canvasElement }) => widenDone(canvasElement, '80%'),
};

/** Multiple non-empty lanes with DONE at 80%: occupied columns remain readable while empty ones compress. */
export const MultipleActiveColumns: Story = {
  args: { tasks: MULTI_LANE_TASKS },
  play: ({ canvasElement }) => widenDone(canvasElement, '80%'),
};
