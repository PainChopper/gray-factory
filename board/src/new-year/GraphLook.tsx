import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Dressing } from '../task-graph/dressing';
import type { ViewName } from '../task-graph/forces';
import type { GraphDress } from './choice';
import { underName } from './graphHost';
import { createDressing, loadPictures, type Pictures } from './graphPaint';
import { startSnow } from './snow';
import './graph.css';

export interface GraphLookProps {
  dress: GraphDress;
  view: ViewName;
  /** The canvas of the graph. */
  canvas: RefObject<HTMLCanvasElement | null>;
  /** Takes what the graph is to draw over its picture. */
  onDressing: (dressing: Dressing | null) => void;
  /** The pictures of the canvas, kept by the window: they are loaded once, whatever is switched afterwards. */
  loadingRef: RefObject<Promise<Pictures> | null>;
}

/**
 * The decorations of the graph window. Those of the page stand under the marker element this renders (`graph.css`), those
 * of the canvas go to the graph.
 */
export function GraphLook({ dress: { weather, capped, hat }, view, canvas, onDressing, loadingRef }: GraphLookProps) {
  /** The names of the last picture of the graph, filled by it. */
  const [names] = useState<Dressing['names']>(() => []);

  const [pictures, setPictures] = useState<Pictures | null>(null);

  useEffect(() => {
    let current = true;
    loadingRef.current ??= loadPictures();
    loadingRef.current.then(
      (loaded) => {
        if (current) setPictures(loaded);
      },
      () => {
        // The pictures have not come: the canvas stays as it is.
      },
    );
    return () => {
      current = false;
    };
  }, [loadingRef]);

  // No wait between the old dressing and the new one: no frame of the graph comes in between.
  useEffect(() => {
    if (pictures === null) return undefined;
    onDressing(createDressing({ weather, capped, hat }, pictures, names));
    return () => {
      names.length = 0;
      onDressing(null);
    };
  }, [pictures, weather, capped, hat, onDressing, names]);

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
    return (x, y, r) => box !== undefined && underName(names, box, x, y, r);
  }).stop, [canvas, names]);
  return <canvas ref={sky} className="graph-ny-snow" aria-hidden="true" />;
}
