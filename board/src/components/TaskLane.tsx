import type { BoardTask, BoardTicket, TaskState } from '../model';
import { isOpenTicket, orderLaneTasks } from '../model';
import { StatePill } from './StatePill';
import { TaskCard } from './TaskCard';

interface TaskLaneProps {
  state: TaskState;
  tasks: BoardTask[];
  /** The tickets of every task, by task number. */
  ticketsOf: (taskId: number) => BoardTicket[];
  now: string;
  selectedTaskId: number | null;
  onSelect: (taskId: number) => void;
}

export function TaskLane({ state, tasks, ticketsOf, now, selectedTaskId, onSelect }: TaskLaneProps) {
  return (
    <section className="lane" data-state={state}>
      <header className="lane-head">
        <StatePill state={state} />
        <span className="lane-count">{tasks.length}</span>
      </header>
      <div className="lane-body">
        {tasks.length === 0 ? (
          <div className="empty">No tasks</div>
        ) : (
          orderLaneTasks(state, tasks).map((task) => {
            const tickets = ticketsOf(task.id);
            return (
              <TaskCard
                key={task.id}
                task={task}
                ticketCount={tickets.length}
                openTicketCount={tickets.filter(isOpenTicket).length}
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
