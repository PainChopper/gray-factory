import { ageStep, formatAge } from '../age';
import type { BoardTask } from '../model';
import { StateIcon } from './StateIcon';

interface TaskCardProps {
  task: BoardTask;
  ticketCount: number;
  openTicketCount: number;
  /** The moment ages are counted to, ISO 8601. */
  now: string;
  selected?: boolean;
  onSelect?: (taskId: number) => void;
}

export function TaskCard({ task, ticketCount, openTicketCount, now, selected = false, onSelect }: TaskCardProps) {
  const select = () => onSelect?.(task.id);
  return (
    <div
      className={selected ? 'card sel' : 'card'}
      data-age={ageStep(task.state, task.updatedAt, now)}
      data-st={task.state}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={select}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          select();
        }
      }}
    >
      <div className="card-top">
        <StateIcon state={task.state} size={15} title={task.state} />
        <span className="num">#{task.id}</span>
        {task.externalId && <span className="ext">{task.externalId}</span>}
      </div>
      <div className="card-title">{task.title}</div>
      <div className="card-meta">
        <span className="tcount">
          <b>{ticketCount}</b> {ticketCount === 1 ? 'ticket' : 'tickets'}
          {ticketCount > 0 && <> &middot; {openTicketCount} open</>}
        </span>
        <span className="age" title="Time since the last change of state">
          in state {formatAge(task.updatedAt, now)}
        </span>
      </div>
    </div>
  );
}
