import { decoratesAll, drawsSnowmen } from '../new-year/choice';
import type { NewYearSetting } from '../new-year/useNewYear';

/**
 * The rows of the New Year look in the settings window: the look, and under it what else it decorates. The graph has a
 * row of its own, which needs `Task graph` too.
 */
export function NewYearUnits({ choice, change, taskGraph }: NewYearSetting & { taskGraph: boolean }) {
  const on = choice.state === 'on';
  return (
    // A group with a name: a screen reader tells then that the second box is a part of the look.
    <div role="group" aria-label="New Year look">
      <label className="unit">
        {/* Unticked here, the balloon leaves too: `closed`, not the `off` of its own box. */}
        <input type="checkbox" checked={on} onChange={(event) => change({ state: event.target.checked ? 'on' : 'closed' })} />
        <span>
          <b>New Year look</b>
          <span className="muted">Snow, or palms where it is warm. Until 6 January.</span>
        </span>
        <svg className="unit-example" viewBox="0 0 72 48" aria-hidden="true">
          <path d="M18 9V37M6 16L30 30M30 16L6 30M14 11L18 15L22 11M14 35L18 31L22 35" fill="none" stroke="#dbeeff" strokeWidth="2" strokeLinecap="round" />
          <path d="M54 44Q50 32 53 20" fill="none" stroke="#b98a52" strokeWidth="4" strokeLinecap="round" />
          <path d="M53 20Q43 13 37 24Q45 19 53 20Q47 6 36 8Q48 10 53 20Q56 5 68 7Q58 10 53 20Q64 13 70 24Q62 18 53 20Z" fill="#3fbf6f" />
        </svg>
      </label>
      <label className="unit unit-nested">
        <input type="checkbox" disabled={!on} checked={decoratesAll(choice)} onChange={(event) => change({ all: event.target.checked })} />
        <span>
          <b>Decorate everything</b>
          <span className="muted">The cards of tasks and tickets, and the task graph.</span>
        </span>
        <svg className="unit-example" viewBox="0 0 72 48" aria-hidden="true">
          <rect x="10" y="14" width="52" height="30" rx="6" fill="var(--card)" stroke="var(--s-done)" strokeWidth="2" />
          <path d="M18 27H50M18 35H40" stroke="var(--muted)" strokeWidth="3" strokeLinecap="round" />
          <path d="M8 16Q8 8 18 10Q26 3 36 9Q46 3 55 10Q65 8 64 16Q60 21 56 16Q52 23 46 17Q40 20 34 16Q28 22 22 17Q16 21 14 16Q10 20 8 16Z" fill="#eef7ff" />
        </svg>
      </label>
      <label className="unit unit-nested">
        <input type="checkbox" disabled={!on || !taskGraph} checked={drawsSnowmen(choice)} onChange={(event) => change({ snowmen: event.target.checked })} />
        <span>
          <b>Snowmen in the graph</b>
          <span className="muted">Tasks as snowmen with long shadows in the colors of the roles.</span>
        </span>
        <svg className="unit-example" viewBox="0 0 72 48" aria-hidden="true">
          <defs>
            <linearGradient id="unit-shadow" gradientUnits="userSpaceOnUse" x1="24" y1="36" x2="68" y2="46">
              <stop offset=".25" stopColor="#ffd84d" />
              <stop offset=".75" stopColor="#5fc48e" />
            </linearGradient>
          </defs>
          <ellipse cx="44" cy="40" rx="24" ry="5.5" transform="rotate(12 44 40)" fill="url(#unit-shadow)" opacity=".7" />
          <circle cx="24" cy="31" r="12" fill="#e3ecf2" />
          <circle cx="24" cy="14" r="8" fill="#f4f9fc" />
          <path d="M18 20Q24 24 30 20M28 21L30 27" fill="none" stroke="var(--s-done)" strokeWidth="3" strokeLinecap="round" />
          <path d="M24 13L31 15L24 16Z" fill="#f08a3c" />
          <circle cx="21.5" cy="12" r="1.2" fill="#27323a" />
          <circle cx="26.5" cy="12" r="1.2" fill="#27323a" />
        </svg>
      </label>
    </div>
  );
}
