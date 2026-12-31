import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { decoratesAll, type Choice } from './choice';
import { SettingsLink } from './SettingsLink';
import { startSnow } from './snow';
import { guessWeather } from './weather';
import { WeatherSwitch } from './WeatherSwitch';
import './look.css';
import './things.css';

interface LookProps {
  choice: Choice;
  onChange: (patch: Partial<Choice>) => void;
  onSettings: () => void;
}

/** The balloon with the check box and, while the box is ticked, the decorations: they stand under `html[data-ny]`. */
export function Look({ choice, onChange, onSettings }: LookProps) {
  const [guess] = useState(() => guessWeather(Intl.DateTimeFormat().resolvedOptions().timeZone));
  const weather = choice.weather ?? guess;
  const on = choice.state === 'on';
  const all = decoratesAll(choice);

  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    if (on) {
      dataset.ny = weather;
      if (all) dataset.nyAll = ''; // the decorations of the cards
    }
    return () => {
      delete dataset.ny;
      delete dataset.nyAll;
    };
  }, [on, weather, all]);

  return (
    <>
      {on && weather === 'snow' && <Snow />}
      <div className="ny-balloon" role="group" aria-label="New Year look">
        <label>
          <input type="checkbox" checked={on} onChange={(event) => onChange({ state: event.target.checked ? 'on' : 'off' })} />
          New Year look
        </label>
        <SettingsLink onClick={onSettings} />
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
                focusRefresh(event.currentTarget);
                onChange({ state: 'closed' });
              }}
            >
              &times;
            </button>
          )}
        </span>
      </div>
    </>
  );
}

function Snow() {
  const canvas = useRef<HTMLCanvasElement>(null);
  // The canvas is rendered below, so the ref is set by the time of the effect.
  useEffect(() => startSnow(canvas.current!), []);
  return <canvas ref={canvas} id="ny-snow" aria-hidden="true" />;
}

/** The labels the header gives its `Refresh` button; the second one while the board is being read. */
const REFRESH = ['Refresh', 'Loading\u2026'];

/** The balloon is about to leave: the keyboard focus goes to `Refresh`. */
function focusRefresh(from: Element) {
  const buttons = from.closest('header')?.querySelectorAll('button') ?? [];
  const refresh = [...buttons].find((button) => REFRESH.includes(button.textContent));
  if (!refresh) return;
  if (!refresh.disabled) {
    refresh.focus();
    return;
  }
  // It is disabled while the board is being read.
  const enabled = new MutationObserver(() => {
    if (refresh.disabled) return;
    enabled.disconnect();
    if (document.activeElement === document.body) refresh.focus();
  });
  enabled.observe(refresh, { attributeFilter: ['disabled'] });
}
