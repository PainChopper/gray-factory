import type { TaskState, TicketState } from '../model';

export function StatePill({ state }: { state: TaskState | TicketState }) {
  return (
    <span className="pill" data-s={state}>
      {state}
    </span>
  );
}
