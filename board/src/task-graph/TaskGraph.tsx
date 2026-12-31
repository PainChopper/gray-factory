import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { BoardAddress } from '../boardAddress';
import { StatePill } from '../components/StatePill';
import type { BoardSnapshot } from '../model';
import type { GraphMemory } from './carry';
import { createGraphView, type GraphView } from './graph';
import { graphData } from './graphData';
import { ROLE_COLORS } from './stateShapes';
import { countLine, type Counts, type TipInfo } from './tip';

interface TaskGraphProps {
  board: BoardSnapshot;
  /** Where the circles were left, kept by the page. */
  memory: GraphMemory;
  /** A double click or a double tap on a circle. */
  onOpen: (address: BoardAddress) => void;
}

const MODES = [
  { mode: 'tasks', label: 'Tasks' },
  { mode: 'tickets', label: 'Tasks and tickets' },
] as const;

/** The graph of the tasks of the board, as the board is now. */
export function TaskGraph({ board, memory, onOpen }: TaskGraphProps) {
  const { tasks, tickets, links, taskLinks } = board;
  const data = useMemo(() => graphData({ tasks, tickets, links, taskLinks }), [tasks, tickets, links, taskLinks]);
  // The graph is made once, of the first data; the later ones are given to `update`.
  const [first] = useState(data);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<GraphView | null>(null);
  // The graph lives longer than one `onOpen`, which changes with the board.
  const openRef = useRef(onOpen);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [tip, setTip] = useState<TipInfo | null>(null);

  useLayoutEffect(() => {
    openRef.current = onOpen;
  });

  useEffect(() => {
    // Both elements are drawn at every render.
    const view = createGraphView({
      canvas: canvasRef.current!, tip: tipRef.current!, data: first, memory,
      onTip: setTip, onCounts: setCounts, onOpen: (address) => openRef.current(address), onError: (error) => setFailure({ error }),
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [first, memory]);

  useEffect(() => {
    viewRef.current?.update(data);
  }, [data]);

  // Before the paint: a tooltip with new words must not show at the place of the old ones.
  useLayoutEffect(() => {
    viewRef.current?.placeTip();
  }, [tip]);

  // To the error boundary around the graph.
  if (failure) throw failure.error;

  return (
    <>
      <div className="graph-tools">
        <div className="graph-modes" role="group" aria-label="What to show">
          {MODES.map(({ mode, label }) => (
            <button key={mode} type="button" className="btn ghost" aria-pressed={counts?.mode === mode} onClick={() => viewRef.current?.setMode(mode)}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="btn ghost icon-btn" title="Show everything" onClick={() => viewRef.current?.fit()}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M1 4.5V1h3.5M9.5 1H13v3.5M13 9.5V13H9.5M4.5 13H1V9.5" />
          </svg>
          Fit
        </button>
      </div>
      <div className="graph-stage">
        <canvas ref={canvasRef} role="img" aria-label="Graph of the tasks and the links between them" />
        {counts?.visible === 0 && (
          <div className="graph-none">{counts.tasks === 0 ? 'The board has no tasks yet.' : 'Nothing to draw: no task is linked to another.'}</div>
        )}
        <div ref={tipRef} className={tip ? 'graph-tip on' : 'graph-tip'} role="tooltip">
          {tip && (
            <>
              <div className="graph-tip-head">
                <b>{tip.number}</b>
                {tip.role && (
                  <span className="graph-tip-role" style={{ background: ROLE_COLORS[tip.role] }}>
                    {tip.role}
                  </span>
                )}
                <StatePill state={tip.state} />
              </div>
              <div className="graph-tip-title">{tip.title}</div>
              <div className="graph-tip-more">
                {tip.lines.map((line) => (
                  <div key={line}>{line}</div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      <div className="graph-count">{counts && countLine(counts)}</div>
    </>
  );
}
