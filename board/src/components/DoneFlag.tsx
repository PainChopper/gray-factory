import { StateIcon } from './StateIcon';

/** The canonical emerald-gold flag that marks a finished task or ticket. */
export function DoneFlag({ size = 16 }: { size?: number }) {
  return <StateIcon state="DONE" size={size} title="Done" />;
}
