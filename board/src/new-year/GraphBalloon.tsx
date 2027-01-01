import type { Choice } from './choice';
import { LookBalloon } from './LookBalloon';
import type { Weather } from './weather';
import './look.css';
import './graphBalloon.css';

export interface GraphBalloonProps {
  on: boolean;
  weather: Weather;
  onChange: (patch: Partial<Choice>) => void;
}

/** The balloon in the task graph window; it is drawn among the panels. */
export function GraphBalloon(props: GraphBalloonProps) {
  return <LookBalloon {...props} hint="New Year look" onClose={focusSettings} />;
}

/** The balloon is about to leave: the keyboard focus goes to the head of the first panel. */
function focusSettings(from: Element) {
  from.closest('.graph-panels')?.querySelector('summary')?.focus();
}
