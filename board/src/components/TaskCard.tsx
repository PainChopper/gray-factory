import { ageStep, formatAge } from '../age';
import { resolveTaskClientActivity } from '../clientActivity';
import type { BoardTask } from '../model';
import { ClientIndicator } from './ClientIndicator';
import { BlockedIcon } from './ReportBadges';
import { StateIcon } from './StateIcon';

interface TaskCardProps {
  task: BoardTask;
  ticketCount: number;
  openTicketCount: number;
  /** Tickets with a filled `BLOCKED` section, to be marked on the card; zero draws nothing. */
  blockedCount?: number;
  /** The moment ages are counted to, ISO 8601. */
  now: string;
  selected?: boolean;
  onSelect?: (taskId: number) => void;
}

export function TaskCard({ task, ticketCount, openTicketCount, blockedCount = 0, now, selected = false, onSelect }: TaskCardProps) {
  const select = () => onSelect?.(task.id);
  const clientActivity = resolveTaskClientActivity(task);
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
        {blockedCount > 0 && (
          <span className="task-blocked" title={`Tickets with a BLOCKED section in the report: ${blockedCount}`}>
            <BlockedIcon />
            <b>{blockedCount}</b>
          </span>
        )}
        <ClientIndicator
          activity={clientActivity}
          size={14}
          title={`Task #${task.id}`}
          subtitle={task.state}
          className="card-cli-top"
        />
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
