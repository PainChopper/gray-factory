import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Dressing } from '../task-graph/dressing';
import type { ViewName } from '../task-graph/forces';
import type { GraphDress } from './choice';
import { createDressing, loadPictures } from './graphPaint';
import { startSnow } from './snow';
import './graph.css';

export interface GraphLookProps {
  dress: GraphDress;
  view: ViewName;
  /** The canvas of the graph. */
  canvas: RefObject<HTMLCanvasElement | null>;
  /** Takes what the graph is to draw over its picture. */
  onDressing: (dressing: Dressing | null) => void;
}

/**
 * The decorations of the graph window. Those of the page stand under the marker element this renders (`graph.css`), those
 * of the canvas go to the graph.
 */
export function GraphLook({ dress: { weather, capped, hat, snowBalls }, view, canvas, onDressing }: GraphLookProps) {
  /** The names of the last picture of the graph, filled by it. */
  const [names] = useState<Dressing['names']>(() => []);

  useEffect(() => {
    let current = true;
    loadPictures().then(
      (pictures) => {
        if (!current) return;
        onDressing(createDressing({ weather, capped, hat, snowBalls }, pictures, names));
      },
      () => {
        // The pictures have not come: the canvas stays as it is.
      },
    );
    return () => {
      current = false;
      names.length = 0;
      onDressing(null);
    };
  }, [weather, capped, hat, snowBalls, onDressing, names]);

  return (
    <>
      <span className="graph-ny" data-weather={weather} data-capped={capped || undefined} data-view={view} hidden />
      {weather === 'snow' && <Snow canvas={canvas} names={names} />}
    </>
  );
}

/** The snowfall behind the graph and its panels. No flake shines through a name. */
function Snow({ canvas, names }: { canvas: RefObject<HTMLCanvasElement | null>; names: Dressing['names'] }) {
  const sky = useRef<HTMLCanvasElement>(null);
  // The canvas of the sky is rendered below, so the ref is set by the time of the effect.
  useEffect(() => startSnow(sky.current!, () => {
    const box = canvas.current?.getBoundingClientRect();
    return (x, y, r) => box !== undefined && names.some(([a, b, w, h]) => {
      const left = x - box.left, top = y - box.top;
      return left > a - r && left < a + w + r && top > b - r && top < b + h + r;
    });
  }).stop, [canvas, names]);
  return <canvas ref={sky} className="graph-ny-snow" aria-hidden="true" />;
}
