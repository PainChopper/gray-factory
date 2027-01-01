import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { StatePill } from '../components/StatePill';
import { ROLES } from '../model';
import { SLIDER_KEYS, type GraphOptions } from './forces';
import { foundLine, scrollToRow, tableOf, togglePanel, type PanelName, type PanelValues, type TaskRow } from './panels';
import { RoleRamp } from './RoleLegend';
import { ROLE_COLORS, ROLE_PAIRS } from './roles';

/** A window no wider than this has its panels at the bottom, folded and open one at a time. The styles say the same. */
const COMPACT = '(max-width:1190px)';
/** The height of the head of the table, which lies over the rows. */
const TABLE_HEAD = 30;

/** One slider for every setting of the forces that has one: the type asks for each of them. */
const SLIDERS: Record<(typeof SLIDER_KEYS)[number], { label: string; min: number; max: number; step: number; show: (value: number) => string }> = {
  repulsion: { label: 'Repulsion', min: 0.2, max: 3, step: 0.1, show: (v) => `×${v.toFixed(1)}` },
  length: { label: 'Link length', min: 10, max: 200, step: 5, show: String },
  from: { label: 'Show links through tickets from', min: 1, max: 20, step: 1, show: String },
};

const LINES = [
  { label: 'blocks', color: '#ffb454', width: 2, arrow: true },
  { label: 'related', color: '#8da2d6', width: 2.2, arrow: false },
  { label: 'through tickets', color: '#6d868f', width: 1, arrow: false },
];

interface TaskGraphPanelsProps {
  values: PanelValues;
  onValues: (values: PanelValues) => void;
  rows: TaskRow[];
  mode: GraphOptions['mode'];
  /** The task that is lit in the graph. */
  hot: { taskId: number | null; reveal: boolean };
  /** The element that scrolls the table. */
  tableRef: RefObject<HTMLDivElement | null>;
  onPoint: (taskId: number | null) => void;
  onUnlight: () => void;
  /** `coveredFrom`: the height in the window from which the panels may lie over the graph; `Infinity` when they never do. */
  onLook: (taskId: number, coveredFrom: number) => void;
  onOpen: (taskId: number) => void;
  /** Stands among the panels, by its own styles. */
  balloon: ReactNode;
}

/** The settings of the graph and the table of its tasks. */
export function TaskGraphPanels({ values, onValues, rows, mode, hot, tableRef, onPoint, onUnlight, onLook, onOpen, balloon }: TaskGraphPanelsProps) {
  const [open, setOpen] = useState(() => {
    const unfolded = !window.matchMedia(COMPACT).matches;
    return { settings: unfolded, tasks: unfolded };
  });
  const panelsRef = useRef<HTMLDivElement>(null);
  const { found, hidden } = tableOf(rows, values.query, mode);

  useEffect(() => {
    const compact = window.matchMedia(COMPACT);
    const fold = () => setOpen({ settings: !compact.matches, tasks: !compact.matches });
    compact.addEventListener('change', fold);
    return () => compact.removeEventListener('change', fold);
  }, []);

  // A task pointed at in the graph: its row comes into sight.
  useLayoutEffect(() => {
    const list = tableRef.current;
    const row = hot.reveal && list?.querySelector<HTMLElement>(`[data-task="${hot.taskId}"]`);
    if (!list || !row || !list.clientHeight) return;
    list.scrollTop = scrollToRow({ top: row.offsetTop, height: row.offsetHeight }, list, TABLE_HEAD);
  }, [hot, tableRef]);

  const toggle = (panel: PanelName, unfolded: boolean) => {
    if (open[panel] === unfolded) return;
    const compact = window.matchMedia(COMPACT).matches;
    if (unfolded && compact) onUnlight();
    setOpen((was) => togglePanel(was, panel, unfolded, compact));
  };

  const look = (taskId: number) => {
    const coveredFrom = window.matchMedia(COMPACT).matches ? (panelsRef.current?.getBoundingClientRect().top ?? Infinity) : Infinity;
    onPoint(taskId);
    onLook(taskId, coveredFrom);
  };

  return (
    <div className="graph-side">
      <div ref={panelsRef} className="graph-panels">
        {balloon}
        <details className="graph-panel graph-settings" open={open.settings} onToggle={(event) => toggle('settings', event.currentTarget.open)}>
          <summary>Settings</summary>
          <div className="graph-set">
            <input
              className="graph-search"
              type="search"
              placeholder="Search by number or title"
              aria-label="Search by number or title"
              autoComplete="off"
              spellCheck={false}
              value={values.query}
              onChange={(event) => onValues({ ...values, query: event.target.value })}
              onKeyDown={(event) => {
                // Not left to the browser: not every one clears the field before it closes the window.
                if (event.key !== 'Escape' || !values.query) return;
                event.preventDefault();
                onValues({ ...values, query: '' });
              }}
            />
            <p className="graph-found" role="status">
              {values.query.trim() && foundLine(found.length, hidden)}
            </p>
            {SLIDER_KEYS.map((key) => {
              const { label, min, max, step, show } = SLIDERS[key];
              const filled: CSSProperties & Record<'--p', string> = { '--p': `${((values[key] - min) / (max - min)) * 100}%` };
              return (
                <label key={key} className="graph-row">
                  {label}
                  <output>{show(values[key])}</output>
                  <input type="range" aria-label={label} min={min} max={max} step={step} value={values[key]} style={filled} onChange={(event) => onValues({ ...values, [key]: Number(event.target.value) })} />
                </label>
              );
            })}
            <label className="graph-check">
              {/* The columns and the tiles show every task anyway. */}
              <input type="checkbox" checked={values.alone} disabled={values.view !== 'graph'} onChange={(event) => onValues({ ...values, alone: event.target.checked })} />
              Show tasks without links
            </label>
            <div className="graph-legend">
              {LINES.map(({ label, color, width, arrow }) => (
                <span key={label}>
                  <svg width="26" height="10" aria-hidden="true">
                    <path d={arrow ? 'M1 5h17' : 'M1 5h22'} stroke={color} strokeWidth={width} />
                    {arrow && <path d="M17 1l8 4-8 4z" fill={color} />}
                  </svg>
                  {label}
                </span>
              ))}
              {/* While the circles are in the colours of the roles, the roles have their legend under the graph. */}
              {values.color === 'state' && mode === 'tickets' &&
                ROLES.map((role) => (
                  <span key={role}>
                    <i style={{ background: ROLE_COLORS[role] }} />
                    {role.toLowerCase()}
                  </span>
                ))}
            </div>
            {values.color === 'blend' && (
              <div className="graph-legend graph-mixes" role="group" aria-label="Mixtures of two roles">
                {ROLE_PAIRS.map(([a, b]) => (
                  <span key={a + b} title={`${a.toLowerCase()} and ${b.toLowerCase()}`}>
                    {a[0]}
                    <RoleRamp from={a} to={b} />
                    {b[0]}
                  </span>
                ))}
              </div>
            )}
          </div>
        </details>
        {/* The table stands beside its `details`, not in it: older browsers give what is inside no share of the height. */}
        <div className={open.tasks ? 'graph-panel graph-tasks unfolded' : 'graph-panel graph-tasks'}>
          <details open={open.tasks} onToggle={(event) => toggle('tasks', event.currentTarget.open)}>
            <summary>
              Tasks <b>{found.length}</b>
            </summary>
          </details>
          <div ref={tableRef} className="graph-table" hidden={!open.tasks}>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Title</th>
                  <th>State</th>
                  <th>Links</th>
                </tr>
              </thead>
              <tbody>
                {found.map((row) => (
                  <tr
                    key={row.id}
                    data-task={row.id}
                    className={hot.taskId === row.id ? 'hot' : undefined}
                    onPointerEnter={(event) => {
                      if (event.pointerType !== 'touch') onPoint(row.id);
                    }}
                    onPointerLeave={(event) => {
                      if (event.pointerType !== 'touch') onPoint(null);
                    }}
                    onClick={() => look(row.id)}
                    onDoubleClick={() => onOpen(row.id)}
                  >
                    <td>{row.id}</td>
                    <td>
                      {/* The row for a keyboard: its click comes up to the row. */}
                      <button
                        type="button"
                        title="Show in the graph; double click or Shift+Enter opens the task"
                        onFocus={() => onPoint(row.id)}
                        onBlur={() => onPoint(null)}
                        onKeyDown={(event) => {
                          if (event.key !== 'Enter' || !event.shiftKey) return;
                          event.preventDefault();
                          onOpen(row.id);
                        }}
                      >
                        {row.title}
                      </button>
                    </td>
                    <td>
                      <StatePill state={row.state} />
                    </td>
                    <td>{row.links}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {found.length === 0 && <div className="graph-no-rows">{values.query.trim() ? 'No task matches.' : 'No task to show.'}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
