import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { TASK_STATES, type BoardSnapshot, type BoardTask, type BoardTicket, type TaskState } from '../model';
import { ErrorBoundary } from './ErrorBoundary';
import { computeLaneGridTemplate, toggleLaneExpand, type ExpandedLane, type LaneExpandMode } from './laneWidth';
import { partMark } from './pageParts';
import { revealSelectedCard } from './revealCard';
import { TaskLane } from './TaskLane';

interface TaskLanesProps {
  snapshot: BoardSnapshot;
  /** The tickets of every task, by task number. */
  ticketsOf: (taskId: number) => BoardTicket[];
  /** The open tasks each task waits for, by task number. */
  blockersOf: (taskId: number) => readonly number[];
  selectedTaskId: number | null;
  onSelect: (taskId: number) => void;
  /** The selected card is scrolled into its lane's view after each change of this count, and when the columns appear with the count already above zero, as on a page opened by an address. */
  moves: number;
}

/** The tasks of the board in a column for each state; one column at a time may be widened. */
export function TaskLanes({ snapshot, ticketsOf, blockersOf, selectedTaskId, onSelect, moves }: TaskLanesProps) {
  const { tasks, generatedAt } = snapshot;
  const lanesRef = useRef<HTMLDivElement>(null);
  const [expandedLane, setExpandedLane] = useState<ExpandedLane>(null);

  useLayoutEffect(() => {
    if (moves > 0 && lanesRef.current) revealSelectedCard(lanesRef.current);
  }, [moves]);

  const toggleExpandLane = (state: TaskState, mode: LaneExpandMode) => setExpandedLane((prev) => toggleLaneExpand(prev, state, mode));
  const restoreLaneWidth = () => setExpandedLane(null);

  const tasksByState = useMemo(() => {
    const grouped: Record<TaskState, BoardTask[]> = {
      NEW: [],
      IN_PROGRESS: [],
      PAUSED: [],
      BLOCKED: [],
      IN_REVIEW: [],
      DONE: [],
      CANCELLED: [],
    };
    for (const task of tasks) {
      grouped[task.state].push(task);
    }
    return grouped;
  }, [tasks]);

  const laneLayout = useMemo(
    () =>
      computeLaneGridTemplate(
        TASK_STATES.map((state) => ({ state, count: tasksByState[state].length })),
        expandedLane,
      ),
    [tasksByState, expandedLane],
  );

  return (
    <div id="lanes" {...partMark('lanes')} ref={lanesRef} style={{ gridTemplateColumns: laneLayout.gridTemplateColumns }}>
      {TASK_STATES.map((state) => {
        const layout = laneLayout.byState[state];
        return (
          <ErrorBoundary key={state} part={`the column ${state}`} resetKeys={[snapshot]}>
            <TaskLane
              state={state}
              tasks={tasksByState[state]}
              ticketsOf={ticketsOf}
              blockersOf={blockersOf}
              now={generatedAt}
              selectedTaskId={selectedTaskId}
              onSelect={onSelect}
              expandMode={layout?.isExpanded ? expandedLane?.mode ?? null : null}
              compressed={layout?.compressed ?? false}
              onToggleExpand={toggleExpandLane}
              onRestoreWidth={restoreLaneWidth}
            />
          </ErrorBoundary>
        );
      })}
    </div>
  );
}
