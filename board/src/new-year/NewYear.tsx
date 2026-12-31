import { useEffect, useState } from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { readChoice, saveChoice } from './memory';
import { NO_CHOICE, type Choice } from './choice';
import { seasonOf } from './season';

// A function of its own: the build then reports a style that fails to load through the same promise as the script.
const loadLook = () => import('./Look');

/**
 * The New Year look of the page, the last child of its header. Outside the season, and after the reader has closed it,
 * it adds nothing to the page and loads neither its styles nor its pictures.
 */
export function NewYear() {
  const [season, setSeason] = useState(() => seasonOf(new Date()));

  // A tab stays open for days: the date is asked again when the reader comes back to it.
  useEffect(() => {
    const check = () => {
      if (!document.hidden) setSeason(seasonOf(new Date()));
    };
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);

  return season === null ? null : <Season key={season} season={season} />;
}

function Season({ season }: { season: number }) {
  const [choice, setChoice] = useState(() => readChoice(season) ?? NO_CHOICE);
  const [look, setLook] = useState<Awaited<ReturnType<typeof loadLook>> | null>(null);
  const closed = choice.state === 'closed';

  // Another tab may have changed the choice. Where nothing is kept, with cookies forbidden, the choice of this tab stays.
  useEffect(() => {
    const reread = () => {
      if (!document.hidden) setChoice((current) => readChoice(season) ?? current);
    };
    document.addEventListener('visibilitychange', reread);
    return () => document.removeEventListener('visibilitychange', reread);
  }, [season]);

  useEffect(() => {
    if (closed) return undefined;
    let current = true;
    loadLook().then(
      (loaded) => {
        if (current) setLook(loaded);
      },
      () => {
        // The pictures have not come: the board stays as it is.
      },
    );
    return () => {
      current = false;
    };
  }, [closed]);

  if (closed || look === null) return null;

  const change = (next: Choice) => {
    saveChoice(season, next);
    setChoice(next);
  };

  return (
    <ErrorBoundary part="the New Year look" resetKeys={[]}>
      <look.Look choice={choice} onChange={change} />
    </ErrorBoundary>
  );
}
