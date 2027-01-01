import { useEffect, useLayoutEffect, useRef } from 'react';
import { decoratesAll, type Choice } from './choice';
import { LookBalloon } from './LookBalloon';
import { SettingsLink } from './SettingsLink';
import { startSnow } from './snow';
import type { Weather } from './weather';
import './look.css';
import './things.css';

interface LookProps {
  choice: Choice;
  onChange: (patch: Partial<Choice>) => void;
  onSettings: () => void;
  weather: Weather;
  covered: boolean;
}

/**
 * The balloon with the check box and, while the box is ticked, the decorations: they stand under `html[data-ny]`, and
 * those of the cards under `html[data-ny-all]`.
 */
export function Look({ choice, weather, onChange, onSettings, covered }: LookProps) {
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
      {on && weather === 'snow' && <Snow held={covered} />}
      <LookBalloon on={on} weather={weather} onChange={onChange} onClose={focusRefresh} link={<SettingsLink onClick={onSettings} />} />
    </>
  );
}

function Snow({ held }: { held: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const snow = useRef<ReturnType<typeof startSnow> | null>(null);
  // The canvas is rendered below, so the ref is set by the time of the effect.
  useEffect(() => {
    const started = startSnow(canvas.current!);
    snow.current = started;
    return started.stop;
  }, []);
  useEffect(() => snow.current?.hold(held), [held]);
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
