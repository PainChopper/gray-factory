import type { ItemState } from '../model';
import { STATE_META, StateIcon } from './StateIcon';

interface StatePillProps {
  state: ItemState;
}

export function StatePill({ state }: StatePillProps) {
  return (
    <span className="pill" data-s={state} title={STATE_META[state].title}>
      <StateIcon state={state} size={14} />
      <span>{state}</span>
    </span>
  );
}
