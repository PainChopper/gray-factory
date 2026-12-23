import type { BoardTask, BoardTicket, TaskState } from '../model';
import { isOpenTicket, orderLaneTasks, taskBlockedCount } from '../model';
import type { LaneExpandMode } from './laneWidth';
import { STATE_META, StateIcon } from './StateIcon';
import { StatePill } from './StatePill';
import { TaskCard } from './TaskCard';

const WIDTH_OPTIONS: readonly { mode: LaneExpandMode; fillWidth: number; title: string }[] = [
  { mode: '50', fillWidth: 6, title: 'Expand column to 50% width' },
  { mode: '80', fillWidth: 10.2, title: 'Expand column to 80% width' },
];

interface TaskLaneProps {
  state: TaskState;
  tasks: BoardTask[];
  /** The tickets of every task, by task number. */
  ticketsOf: (taskId: number) => BoardTicket[];
  /** The open tasks each task waits for, by task number. */
  blockersOf?: (taskId: number) => readonly number[];
  now: string;
  selectedTaskId: number | null;
  onSelect: (taskId: number) => void;
  /** Active width mode for this lane, or null when unexpanded. */
  expandMode?: LaneExpandMode | null;
  /** True when another lane is expanded and this empty lane is narrowed to a compact strip. */
  compressed?: boolean;
  /** Toggles 50% / 80% expansion on this lane. */
  onToggleExpand?: (state: TaskState, mode: LaneExpandMode) => void;
  /** Restores normal 7-column widths when clicking a compressed empty lane strip. */
  onRestoreWidth?: () => void;
}

export function TaskLane({
  state,
  tasks,
  ticketsOf,
  blockersOf,
  now,
  selectedTaskId,
  onSelect,
  expandMode = null,
  compressed = false,
  onToggleExpand,
  onRestoreWidth,
}: TaskLaneProps) {
  const isCompactEmpty = compressed && tasks.length === 0;
  const laneClass = expandMode
    ? `lane lane-expanded lane-expanded-${expandMode}`
    : isCompactEmpty
      ? 'lane lane-compressed'
      : 'lane';
  const compactRestoreProps =
    isCompactEmpty && onRestoreWidth
      ? {
          role: 'button' as const,
          tabIndex: 0,
          title: `${STATE_META[state].title} (0 tasks) — click to restore normal column widths`,
          'aria-label': `${state} column, 0 tasks. Restore normal column widths`,
          onClick: onRestoreWidth,
          onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onRestoreWidth();
            }
          },
        }
      : {};

  return (
    <section
      className={laneClass}
      data-state={state}
      data-expand={expandMode ?? undefined}
      data-compressed={isCompactEmpty ? 'true' : undefined}
      {...compactRestoreProps}
    >
      <header className="lane-head">
        {isCompactEmpty ? (
          <StateIcon state={state} size={18} title={STATE_META[state].title} />
        ) : (
          <>
            <StatePill state={state} />
            <div className="lane-width-ctrl" role="group" aria-label={`Column width for ${state}`}>
              {WIDTH_OPTIONS.map((option) => {
                const active = expandMode === option.mode;
                const label = active ? 'Restore normal column width' : option.title;
                return (
                  <button
                    key={option.mode}
                    type="button"
                    className={active ? 'lane-width-btn active' : 'lane-width-btn'}
                    aria-pressed={active}
                    aria-label={active ? `Restore normal width for ${state}` : `${option.title} (${state})`}
                    title={label}
                    onClick={() => onToggleExpand?.(state, option.mode)}
                  >
                    <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true">
                      <rect x="0.75" y="0.75" width="14.5" height="10.5" rx="2" fill="none" stroke="currentColor" strokeWidth="1.2" />
                      <rect x="1.6" y="1.6" width={option.fillWidth} height="8.8" rx="0.9" fill="currentColor" />
                    </svg>
                  </button>
                );
              })}
            </div>
          </>
        )}
        <span className="lane-count">{tasks.length}</span>
      </header>
      <div className="lane-body">
        {tasks.length === 0 ? (
          <div className="empty">No tasks</div>
        ) : (
          orderLaneTasks(tasks).map((task) => {
            const tickets = ticketsOf(task.id);
            return (
              <TaskCard
                key={task.id}
                task={task}
                ticketCount={tickets.length}
                openTicketCount={tickets.filter(isOpenTicket).length}
                blockedCount={taskBlockedCount(task.state, tickets)}
                blockers={blockersOf?.(task.id)}
                now={now}
                selected={task.id === selectedTaskId}
                onSelect={onSelect}
              />
            );
          })
        )}
      </div>
    </section>
  );
}
