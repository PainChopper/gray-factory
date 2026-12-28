import type { ItemState } from '../model';
import { STATE_META, StateIcon } from './StateIcon';

interface StatePillProps {
  state: ItemState;
  iconSize?: number;
}

export function StatePill({ state, iconSize = 14 }: StatePillProps) {
  return (
    <span className="pill" data-s={state} title={STATE_META[state].title}>
      <StateIcon state={state} size={iconSize} />
      <span>{state}</span>
    </span>
  );
}
