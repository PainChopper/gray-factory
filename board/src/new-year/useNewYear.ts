import { useEffect, useState } from 'react';
import { NO_CHOICE, type Choice } from './choice.ts';
import { readChoice, saveChoice } from './memory.ts';
import { seasonOf } from './season.ts';
import { guessWeather, type Weather } from './weather.ts';

export interface NewYearSetting {
  choice: Choice;
  /** The weather of the page: the picked one, or the one guessed by the time zone. */
  weather: Weather;
  change: (patch: Partial<Choice>) => void;
}

interface Kept {
  season: number;
  choice: Choice;
}

/** The season of today with the choice made for it. Where nothing is kept, the choice `before` of the same season stays. */
function read(before: Kept | null): Kept | null {
  const season = seasonOf(new Date());
  if (season === null) return null;
  return { season, choice: readChoice(season) ?? (before?.season === season ? before.choice : NO_CHOICE) };
}

/**
 * The reader's choice about the New Year look, for all that shows it or changes it; `null` outside the season. It is
 * called once, by `App`: the balloon and the settings window cannot differ then.
 */
export function useNewYear(): NewYearSetting | null {
  const [kept, setKept] = useState(() => read(null));
  const [guess] = useState(() => guessWeather(Intl.DateTimeFormat().resolvedOptions().timeZone));

  // A tab stays open for days, and another one may have changed the choice: both are asked again when the reader comes back.
  useEffect(() => {
    const reread = () => {
      if (!document.hidden) setKept(read);
    };
    document.addEventListener('visibilitychange', reread);
    return () => document.removeEventListener('visibilitychange', reread);
  }, []);

  if (kept === null) return null;

  const change = (patch: Partial<Choice>) => {
    // Over what is kept now: a tab that has stayed in sight has not reread what another one has changed.
    const choice = { ...(readChoice(kept.season) ?? kept.choice), ...patch };
    saveChoice(kept.season, choice);
    setKept({ season: kept.season, choice });
  };

  return { choice: kept.choice, weather: kept.choice.weather ?? guess, change };
}
