import type { ReactNode } from 'react';
import type { Choice } from './choice';
import type { Weather } from './weather';
import { WeatherSwitch } from './WeatherSwitch';

interface LookBalloonProps {
  /** Whether the box is ticked. */
  on: boolean;
  weather: Weather;
  onChange: (patch: Partial<Choice>) => void;
  /** The balloon is about to be closed: the keyboard focus goes elsewhere. */
  onClose: (from: Element) => void;
  /** Stands between the words and the buttons. */
  link?: ReactNode;
  /** The tooltip of the box, where its words may be hidden. */
  hint?: string;
}

/** The balloon of the New Year look, on the board and in the task graph. Its styles are in `look.css`. */
export function LookBalloon({ on, weather, onChange, onClose, link, hint }: LookBalloonProps) {
  return (
    <div className="ny-balloon" role="group" aria-label="New Year look">
      <label title={hint}>
        <input type="checkbox" aria-label="New Year look" checked={on} onChange={(event) => onChange({ state: event.target.checked ? 'on' : 'off' })} />
        <span className="ny-words">New Year look</span>
      </label>
      {link}
      {/* One place of one width at the right end, so that the balloon does not move. */}
      <span className="ny-end">
        {on ? (
          <WeatherSwitch weather={weather} onPick={(picked) => onChange({ weather: picked })} />
        ) : (
          <button
            type="button"
            className="ny-close"
            aria-label="Close until the next New Year"
            title="Close until the next New Year"
            onClick={(event) => {
              onClose(event.currentTarget);
              onChange({ state: 'closed' });
            }}
          >
            &times;
          </button>
        )}
      </span>
    </div>
  );
}
