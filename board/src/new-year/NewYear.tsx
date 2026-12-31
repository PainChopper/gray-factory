import { useEffect, useState } from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import type { NewYearSetting } from './useNewYear';

// A function of its own: the build then reports a style that fails to load through the same promise as the script.
const loadLook = () => import('./Look');

interface NewYearProps extends NewYearSetting {
  /** The link of the balloon has been pressed. */
  onSettings: () => void;
  /** A window covers the whole page: the snow is not drawn then. */
  covered: boolean;
}

/**
 * The New Year look of the page, the last child of its header; it is rendered in the season only. After the reader has
 * closed it, it adds nothing to the page and loads neither its styles nor its pictures.
 */
export function NewYear({ choice, weather, change, onSettings, covered }: NewYearProps) {
  const [look, setLook] = useState<Awaited<ReturnType<typeof loadLook>> | null>(null);
  const closed = choice.state === 'closed';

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

  return (
    <ErrorBoundary part="the New Year look" resetKeys={[]}>
      <look.Look choice={choice} weather={weather} onChange={change} onSettings={onSettings} covered={covered} />
    </ErrorBoundary>
  );
}
