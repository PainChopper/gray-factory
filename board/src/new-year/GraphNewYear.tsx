import { useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import type { GraphDress } from './choice';
import type { GraphLookProps } from './GraphLook';
import type { Pictures } from './graphPaint';
import type { NewYearSetting } from './useNewYear';

// Functions of their own: the build then reports a style that fails to load through the same promise as the script.
const loadLook = () => import('./GraphLook');
const loadBalloon = () => import('./GraphBalloon');

/** The module of `load`, asked for while it is wanted; `null` until it has come, and for good if it does not. */
function useLoaded<T>(load: () => Promise<T>, wanted: boolean): T | null {
  const [code, setCode] = useState<T | null>(null);

  useEffect(() => {
    if (!wanted) return undefined;
    let current = true;
    load().then(
      (loaded) => {
        if (current) setCode(() => loaded);
      },
      () => {
        // The code has not come: the graph stays as it is.
      },
    );
    return () => {
      current = false;
    };
  }, [load, wanted]);

  return code;
}

/**
 * The New Year decorations of the task graph, in its window. With `dress` `null` it adds nothing to the window and loads
 * neither its styles nor its pictures.
 */
export function GraphNewYear({ dress, ...props }: Omit<GraphLookProps, 'dress' | 'loadingRef'> & { dress: GraphDress | null }) {
  const look = useLoaded(loadLook, dress !== null);
  const loadingRef = useRef<Promise<Pictures>>(null);

  if (dress === null || look === null) return null;

  return (
    <ErrorBoundary part="the New Year look" resetKeys={[]}>
      <look.GraphLook dress={dress} loadingRef={loadingRef} {...props} />
    </ErrorBoundary>
  );
}

/** The balloon of the graph window. Outside the season and after it has been closed there is none, and nothing is loaded. */
export function GraphNewYearBalloon({ setting }: { setting: NewYearSetting | null }) {
  const wanted = setting !== null && setting.choice.state !== 'closed';
  const code = useLoaded(loadBalloon, wanted);

  if (!wanted || code === null) return null;

  return (
    <ErrorBoundary part="the New Year balloon" resetKeys={[]}>
      <code.GraphBalloon on={setting.choice.state === 'on'} weather={setting.weather} onChange={setting.change} />
    </ErrorBoundary>
  );
}
