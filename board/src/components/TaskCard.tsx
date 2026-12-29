import { ageStep, formatAge } from '../age';
import { resolveTaskClientActivity } from '../clientActivity';
import type { BoardTask } from '../model';
import { ClientIndicator } from './ClientIndicator';
import { partMark } from './pageParts';
import { BlockedIcon } from './ReportBadges';
import { TaskLinkIcon } from './TaskLinkIcon';
import { StateIcon } from './StateIcon';

interface TaskCardProps {
  task: BoardTask;
  ticketCount: number;
  openTicketCount: number;
  /** Open tickets with a filled `BLOCKED` section, to be marked on the card; zero draws nothing. */
  blockedCount: number;
  /** The open tasks this one waits for, to be named on the card; none draws nothing. */
  blockers: readonly number[];
  /** The moment ages are counted to, ISO 8601. */
  now: string;
  selected: boolean;
  onSelect: (taskId: number) => void;
}

export function TaskCard({ task, ticketCount, openTicketCount, blockedCount, blockers, now, selected, onSelect }: TaskCardProps) {
  const select = () => onSelect(task.id);
  const clientActivity = resolveTaskClientActivity(task);
  const waitsFor = `Waits for ${blockers.map((id) => `#${id}`).join(', ')}`;
  const clientIndicator = (
    <ClientIndicator activity={clientActivity} size={14} title={`Task #${task.id}`} subtitle={task.state} className="card-cli-top" />
  );
  return (
    <div
      className={selected ? 'card sel' : 'card'}
      {...(selected && partMark('selected-card'))}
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
          <span className="task-blocked" title={`Open tickets with a BLOCKED section in the report: ${blockedCount}`}>
            <BlockedIcon />
            <b>{blockedCount}</b>
          </span>
        )}
        {blockers.length > 0 ? (
          // The lock and the client mark stay together, so a crowded card wraps them as one.
          <span className="card-right">
            <span className="card-wait" role="img" aria-label={waitsFor} title={waitsFor}>
              <TaskLinkIcon tone="open" />
              #{blockers[0]}
              {blockers.length > 1 && <span>+{blockers.length - 1}</span>}
            </span>
            {clientIndicator}
          </span>
        ) : (
          clientIndicator
        )}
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
