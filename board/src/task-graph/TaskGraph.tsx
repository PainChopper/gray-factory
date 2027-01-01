import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { BoardAddress } from '../boardAddress';
import { StatePill } from '../components/StatePill';
import type { BoardSnapshot } from '../model';
import type { GraphDress } from '../new-year/choice';
import { GraphNewYear } from '../new-year/GraphNewYear';
import type { Dressing } from './dressing';
import type { GraphMemory } from './memory';
import type { GraphLook } from './figure';
import { createGraphView, type GraphView } from './graph';
import { graphData } from './graphData';
import { TaskGraphPanels } from './TaskGraphPanels';
import type { PanelMemory, TaskRow } from './panels';
import { RoleLegend } from './RoleLegend';
import type { ViewName } from './forces';
import { rolePalette, type ColorMode } from './roles';
import type { Role } from '../model';
import { countLine, type Counts, type TipInfo } from './tip';

interface TaskGraphProps {
  board: BoardSnapshot;
  /** Where the circles were left, kept by the page. */
  memory: GraphMemory;
  /** The search and the sliders, kept by the page too. */
  panels: PanelMemory;
  /** What the tasks are drawn as. */
  look: GraphLook;
  /** The New Year decorations of the window; `null`: none. */
  dress: GraphDress | null;
  /** A double click or a double tap on a circle. */
  onOpen: (address: BoardAddress) => void;
}

const VIEWS: { view: ViewName; label: string; title: string }[] = [
  { view: 'graph', label: 'Graph', title: 'Tasks near those they are linked to' },
  { view: 'kanban', label: 'Kanban', title: 'A column for each state' },
  { view: 'tiles', label: 'Tiles', title: 'A tile for each state, in three layers' },
  { view: 'states', label: 'By state', title: 'A circle with a sector for each state, as large as its share of the tasks' },
  { view: 'roles', label: 'By role', title: 'The same for the role that has the most tickets of a task' },
];

const MODES = [
  { mode: 'tasks', label: 'Tasks' },
  { mode: 'tickets', label: 'Tasks and tickets' },
] as const;

const COLORS: { color: ColorMode; label: string; title?: string }[] = [
  { color: 'state', label: 'State' },
  { color: 'role', label: 'Role' },
  { color: 'blend', label: 'Blend', title: 'One colour mixed from the roles of the task' },
];

/** The graph of the tasks of the board, as the board is now. */
export function TaskGraph({ board, memory, panels, look, dress, onOpen }: TaskGraphProps) {
  const { tasks, tickets, links, taskLinks } = board;
  const data = useMemo(() => graphData({ tasks, tickets, links, taskLinks }), [tasks, tickets, links, taskLinks]);
  // The graph is made once, of the first data; the later ones are given to `update`.
  const [first] = useState(data);
  const [firstLook] = useState(look);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<GraphView | null>(null);
  // The graph lives longer than one `onOpen`, which changes with the board.
  const openRef = useRef(onOpen);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [tip, setTip] = useState<TipInfo | null>(null);
  const [values, setValues] = useState(panels.read);
  /** What is drawn over the picture of the graph. */
  const [dressing, setDressing] = useState<Dressing | null>(null);
  /** The reader has moved something in the tiles. */
  const [arranged, setArranged] = useState(false);
  const [rows, setRows] = useState<TaskRow[]>([]);
  /** The task that is lit in the graph. */
  const [hot, setHot] = useState<{ taskId: number | null; reveal: boolean }>({ taskId: null, reveal: false });
  const tableRef = useRef<HTMLDivElement>(null);
  // A role of the legend: the one chosen by a tap or a key, and the one under the mouse, which comes first.
  const [picked, setPicked] = useState<Role | null>(null);
  const [over, setOver] = useState<Role | null>(null);
  // The legend explains the colours of the circles, or those of the shadows of the snowmen.
  const legend = values.color !== 'state' || look !== null;
  const role = legend ? over ?? picked : null;
  /** The row button that had the focus before new rows: moving a row takes the focus off it. */
  const focused = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    openRef.current = onOpen;
  });

  useEffect(() => {
    // Both elements are drawn at every render.
    const view = createGraphView({
      canvas: canvasRef.current!, tip: tipRef.current!, data: first, memory, values: panels.read(), look: firstLook,
      onTip: setTip, onCounts: setCounts, onFocus: (taskId, reveal) => setHot({ taskId, reveal }),
      onRows: (next) => {
        const active = document.activeElement;
        focused.current = active instanceof HTMLElement && tableRef.current?.contains(active) ? active : null;
        setRows(next);
      },
      onOpen: (address) => openRef.current(address), onEmptyPress: () => setPicked(null), onArranged: setArranged, onError: (error) => setFailure({ error }),
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [first, firstLook, memory, panels]);

  useEffect(() => {
    panels.write(values);
    viewRef.current?.setValues(values);
  }, [panels, values]);

  useEffect(() => {
    viewRef.current?.setLook(look);
  }, [look]);

  useEffect(() => {
    viewRef.current?.setDressing(dressing);
  }, [dressing]);

  useEffect(() => {
    viewRef.current?.setRole(role);
  }, [role]);

  useLayoutEffect(() => {
    const button = focused.current;
    focused.current = null;
    if (button?.isConnected && button !== document.activeElement) button.focus({ preventScroll: true });
  }, [rows]);

  useEffect(() => {
    viewRef.current?.update(data);
  }, [data]);

  // Before the paint: a tooltip with new words must not show at the place of the old ones.
  useLayoutEffect(() => {
    viewRef.current?.placeTip();
  }, [tip, values.color]);

  // To the error boundary around the graph.
  if (failure) throw failure.error;

  return (
    <>
      <GraphNewYear dress={dress} view={values.view} canvas={canvasRef} onDressing={setDressing} />
      <div className="graph-tools">
        <div className="graph-modes graph-views" role="group" aria-label="View">
          {VIEWS.map(({ view, label, title }) => (
            <button key={view} type="button" className="btn ghost" title={title} aria-pressed={values.view === view} onClick={() => setValues({ ...values, view })}>
              {label}
            </button>
          ))}
        </div>
        <div className="graph-modes" role="group" aria-label="What to show">
          {MODES.map(({ mode, label }) => (
            <button key={mode} type="button" className="btn ghost" aria-pressed={counts?.mode === mode} onClick={() => viewRef.current?.setMode(mode)}>
              {label}
            </button>
          ))}
        </div>
        <div className="graph-modes graph-colors" role="group" aria-label="Color of the circles">
          <span aria-hidden="true">Color</span>
          {COLORS.map(({ color, label, title }) => (
            <button
              key={color}
              type="button"
              className="btn ghost"
              title={title}
              aria-pressed={values.color === color}
              onClick={() => {
                setPicked(null);
                setOver(null);
                setValues({ ...values, color });
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="graph-acts">
          {values.view === 'tiles' && (
            <button type="button" className="btn ghost" title="Put the tiles and the tasks you have moved back" disabled={!arranged} onClick={() => viewRef.current?.reset()}>
              Reset
            </button>
          )}
          <button type="button" className="btn ghost icon-btn" title="Show everything" onClick={() => viewRef.current?.fit()}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M1 4.5V1h3.5M9.5 1H13v3.5M13 9.5V13H9.5M4.5 13H1V9.5" />
            </svg>
            Fit
          </button>
        </div>
      </div>
      <div className="graph-body">
        <div className="graph-main">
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
                      <span className="graph-tip-role" style={{ background: rolePalette(values.color)[tip.role] }}>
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
                  {legend && tip.shares.length > 0 && (
                    <div className="graph-tip-shares">
                      {tip.shares.map((share) => (
                        <span key={share.role}>
                          <i style={{ background: rolePalette(values.color)[share.role] }} />
                          {share.role.toLowerCase()} {share.count}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
          <div className="graph-foot">
            <div className="graph-count">{counts && countLine(counts)}</div>
            {legend && (
              <RoleLegend
                // By state, the shadows have the colours of the ring.
                color={values.color === 'blend' ? 'blend' : 'role'}
                picked={picked}
                onOver={setOver}
                onPick={(next) => {
                  viewRef.current?.unlight();
                  setPicked(next);
                }}
              />
            )}
          </div>
        </div>
        <TaskGraphPanels
          values={values}
          onValues={setValues}
          rows={rows}
          mode={counts?.mode ?? 'tasks'}
          hot={hot}
          tableRef={tableRef}
          onPoint={(taskId) => viewRef.current?.point(taskId)}
          onUnlight={() => viewRef.current?.unlight()}
          onLook={(taskId, coveredFrom) => {
            const { top, bottom } = canvasRef.current!.getBoundingClientRect();
            viewRef.current?.lookAt(taskId, Math.min(bottom, coveredFrom) - top);
          }}
          onOpen={(taskId) => openRef.current({ kind: 'task', taskId })}
        />
      </div>
    </>
  );
}
