import { useEffect, useState } from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import type { GraphDress } from './choice';
import type { GraphLookProps } from './GraphLook';

// A function of its own: the build then reports a style that fails to load through the same promise as the script.
const loadLook = () => import('./GraphLook');

/**
 * The New Year look of the task graph, in its window. With `dress` `null` it adds nothing to the window and loads neither
 * its styles nor its pictures.
 */
export function GraphNewYear({ dress, ...props }: Omit<GraphLookProps, 'dress'> & { dress: GraphDress | null }) {
  const [look, setLook] = useState<Awaited<ReturnType<typeof loadLook>> | null>(null);
  const wanted = dress !== null;

  useEffect(() => {
    if (!wanted) return undefined;
    let current = true;
    loadLook().then(
      (loaded) => {
        if (current) setLook(loaded);
      },
      () => {
        // The code has not come: the graph stays as it is.
      },
    );
    return () => {
      current = false;
    };
  }, [wanted]);

  if (dress === null || look === null) return null;

  return (
    <ErrorBoundary part="the New Year look" resetKeys={[]}>
      <look.GraphLook dress={dress} {...props} />
    </ErrorBoundary>
  );
}
