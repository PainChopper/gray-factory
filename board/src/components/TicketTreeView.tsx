import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ageStep, formatAge } from '../age';
import { resolveTaskClientActivity, resolveTicketClientActivity } from '../clientActivity';
import { computeLayoutStructuralKey, layoutTicketGraph, ticketNumber, type TicketLayoutResult } from '../layout/ticketLayout';
import { isOpenTicket, TICKET_STATES, type BoardTask, type BoardTicket, type TicketLink } from '../model';
import { ClientIndicator } from './ClientIndicator';
import type { DocumentTab } from './Markdown';
import { RolePlate } from './RolePlate';
import { StateIcon } from './StateIcon';
import { StatePill } from './StatePill';
import {
  computeFitView,
  computeInitialView,
  computeZoomScale,
  type TreeViewMetrics,
  type ViewTransform,
} from './treeViewportMath';

export { computeFitView, computeInitialView, type TreeViewMetrics } from './treeViewportMath';

export interface TicketTreeViewProps {
  task: BoardTask;
  tickets: BoardTicket[];
  /** All links from the board snapshot; in-task links build the tree, cross-task links render as external chips. */
  links: readonly TicketLink[];
  /** All tickets on the board so cross-task chips can show target task/state and open the dialog. */
  allTicketsById?: ReadonlyMap<string, BoardTicket>;
  now: string;
  onOpenTicket?: (ticket: BoardTicket, initialTab?: DocumentTab) => void;
  /** The panel fills the browser window: the whole tree is fitted on the way in, the opening view on the way out. */
  fullScreen?: boolean;
}

interface ExternalRef {
  ticketId: string;
  direction: 'in' | 'out';
  target?: BoardTicket;
}

type SignalFilter = null | 'merges' | 'cycles';

const CARD_W = 220;
const CARD_H = 132;
const ROOT_TOP = 16;
const ROOT_GAP = 46;

export function TicketTreeView({ task, tickets, links, allTicketsById, now, onOpenTicket, fullScreen = false }: TicketTreeViewProps) {
  const [showTransitive, setShowTransitive] = useState(false);
  const [collapsedRoots, setCollapsedRoots] = useState<Set<string>>(() => new Set());
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [signalFilter, setSignalFilter] = useState<SignalFilter>(null);
  const [rootHeight, setRootHeight] = useState(112);

  // Reset per-task view toggles only when switching to a different task.
  useEffect(() => {
    setCollapsedRoots(new Set());
    setHoveredId(null);
    setSignalFilter(null);
  }, [task.id]);

  const ticketById = useMemo(() => new Map<string, BoardTicket>(tickets.map((t) => [t.ticketId, t])), [tickets]);

  const layoutInputs = useMemo(
    () => tickets.map((t) => ({ id: t.ticketId, state: t.state, width: CARD_W, height: CARD_H })),
    [tickets],
  );

  // Stable structural cache: 5-second auto-refresh with identical graph structure reuses exact coordinates.
  const layoutKey = useMemo(
    () => computeLayoutStructuralKey(layoutInputs, links, { showTransitive, collapsedBranchRoots: collapsedRoots }),
    [layoutInputs, links, showTransitive, collapsedRoots],
  );

  const layoutCacheRef = useRef<{ key: string; result: TicketLayoutResult } | null>(null);
  const layout = useMemo<TicketLayoutResult>(() => {
    if (layoutCacheRef.current && layoutCacheRef.current.key === layoutKey) {
      return layoutCacheRef.current.result;
    }
    const computed = layoutTicketGraph(layoutInputs, links, {
      cardWidth: CARD_W,
      cardHeight: CARD_H,
      showTransitive,
      collapsedBranchRoots: collapsedRoots,
    });
    layoutCacheRef.current = { key: layoutKey, result: computed };
    return computed;
  }, [layoutKey, layoutInputs, links, showTransitive, collapsedRoots]);

  // Cross-task mentions displayed as external chips on each ticket card.
  const externalRefsByTicket = useMemo(() => {
    const map = new Map<string, ExternalRef[]>();
    const seen = new Map<string, Set<string>>();
    const addRef = (ownerId: string, otherId: string, direction: 'in' | 'out') => {
      let set = seen.get(ownerId);
      if (!set) {
        set = new Set<string>();
        seen.set(ownerId, set);
      }
      if (set.has(otherId)) return;
      set.add(otherId);
      const list = map.get(ownerId) ?? [];
      list.push({ ticketId: otherId, direction, target: allTicketsById?.get(otherId) });
      map.set(ownerId, list);
    };
    for (const link of links) {
      const fromIn = ticketById.has(link.from);
      const toIn = ticketById.has(link.to);
      if (fromIn && !toIn) addRef(link.from, link.to, 'out');
      else if (!fromIn && toIn) addRef(link.to, link.from, 'in');
    }
    for (const list of map.values()) {
      list.sort((a, b) => ticketNumber(a.ticketId) - ticketNumber(b.ticketId));
    }
    return map;
  }, [links, ticketById, allTicketsById]);

  const stateCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of tickets) counts.set(t.state, (counts.get(t.state) ?? 0) + 1);
    return TICKET_STATES.filter((s) => (counts.get(s) ?? 0) > 0).map((s) => ({ state: s, count: counts.get(s)! }));
  }, [tickets]);

  const rootCardWidth = Math.min(560, Math.max(400, layout.width - 48));

  // Measure actual Task Root card height using unscaled layout height so stems attach cleanly even inside scale(...).
  const rootCardRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const el = rootCardRef.current;
    if (!el) return;
    const measure = () => {
      const h = el.offsetHeight;
      if (h > 0) setRootHeight((prev) => (prev !== h ? h : prev));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [task.id, tickets.length, layout.stats.mergeNodeCount, layout.stats.cycleEdgeCount, rootCardWidth]);

  const graphOffsetY = ROOT_TOP + rootHeight + ROOT_GAP;
  const canvasWidth = Math.max(layout.width, rootCardWidth + 68);
  const graphOffsetX = Math.max(0, (canvasWidth - layout.width) / 2);
  const canvasHeight = tickets.length > 0 ? graphOffsetY + layout.height : ROOT_TOP + rootHeight + 80;
  const rootCardX = (canvasWidth - rootCardWidth) / 2;
  const rootBottomX = canvasWidth / 2;
  const rootBottomY = ROOT_TOP + rootHeight;

  // Lightweight Pan/Zoom viewport state & controls.
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState<ViewTransform>({ x: 0, y: 0, scale: 1 });
  const [dragging, setDragging] = useState(false);
  const dragOriginRef = useRef<{ pointerId: number; startX: number; startY: number; viewX: number; viewY: number } | null>(null);
  const userAdjustedViewRef = useRef(false);
  const fittedStateRef = useRef<{ taskId: number; rootHeight: number } | null>(null);

  const applyViewportFit = useCallback(
    (compute: (metrics: TreeViewMetrics) => ViewTransform): boolean => {
      const vp = viewportRef.current;
      if (!vp) return false;
      const rect = vp.getBoundingClientRect();
      const viewportWidth = vp.clientWidth || rect.width;
      const viewportHeight = vp.clientHeight || rect.height;
      if (viewportWidth <= 0 || viewportHeight <= 0) return false;
      setView(
        compute({
          viewportWidth,
          viewportHeight,
          canvasWidth,
          canvasHeight,
          rootBottomX,
        }),
      );
      return true;
    },
    [canvasWidth, canvasHeight, rootBottomX],
  );

  // A tree mounted inside the expanded panel (switching back from Kanban) opens fitted whole, as on Fit.
  const fitInitialView = useCallback(
    () => applyViewportFit(fullScreen ? computeFitView : computeInitialView),
    [applyViewportFit, fullScreen],
  );
  const fitToViewport = useCallback(() => applyViewportFit(computeFitView), [applyViewportFit]);

  // Fit automatically on mount, task switch, or initial root height measurement (never reset after pan/zoom, Fit, or 5-second auto-refresh).
  useLayoutEffect(() => {
    const taskChanged = fittedStateRef.current?.taskId !== task.id;
    if (taskChanged) {
      userAdjustedViewRef.current = false;
    }
    const heightChangedBeforeInteraction = !userAdjustedViewRef.current && fittedStateRef.current?.rootHeight !== rootHeight;
    if (taskChanged || heightChangedBeforeInteraction) {
      if (fitInitialView()) {
        fittedStateRef.current = { taskId: task.id, rootHeight };
      }
    }
  }, [task.id, rootHeight, fitInitialView]);

  // Entering or leaving the expanded panel: the viewport has just changed size, so fit again (state kept, tree not remounted).
  const wasFullScreenRef = useRef(fullScreen);
  useLayoutEffect(() => {
    if (wasFullScreenRef.current === fullScreen) return;
    wasFullScreenRef.current = fullScreen;
    userAdjustedViewRef.current = fullScreen;
    if (applyViewportFit(fullScreen ? computeFitView : computeInitialView)) {
      fittedStateRef.current = { taskId: task.id, rootHeight };
    }
  }, [fullScreen, applyViewportFit, task.id, rootHeight]);

  const zoomAt = useCallback((factor: number, clientX?: number, clientY?: number) => {
    userAdjustedViewRef.current = true;
    const vp = viewportRef.current;
    setView((prev) => {
      const nextScale = computeZoomScale(prev.scale, factor);
      if (nextScale === prev.scale || !vp) return prev;
      const rect = vp.getBoundingClientRect();
      const px = clientX !== undefined ? clientX - rect.left : rect.width / 2;
      const py = clientY !== undefined ? clientY - rect.top : rect.height / 2;
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: px - (px - prev.x) * ratio,
        y: py - (py - prev.y) * ratio,
      };
    });
  }, []);

  const resetZoom = useCallback(() => {
    userAdjustedViewRef.current = true;
    const vp = viewportRef.current;
    const width = vp ? (vp.clientWidth || vp.getBoundingClientRect().width) : canvasWidth;
    setView({ x: Math.round((width - canvasWidth) / 2), y: 20, scale: 1 });
  }, [canvasWidth]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomAt(event.deltaY < 0 ? 1.12 : 1 / 1.12, event.clientX, event.clientY);
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('.tree-node, .task-root, button, a, input, label')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragOriginRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      viewX: view.x,
      viewY: view.y,
    };
    setDragging(true);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin || origin.pointerId !== event.pointerId) return;
    const dx = event.clientX - origin.startX;
    const dy = event.clientY - origin.startY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      userAdjustedViewRef.current = true;
    }
    setView((prev) => ({
      ...prev,
      x: origin.viewX + dx,
      y: origin.viewY + dy,
    }));
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin || origin.pointerId !== event.pointerId) return;
    dragOriginRef.current = null;
    setDragging(false);
  };

  const toggleCollapseBranch = useCallback((rootId: string) => {
    setCollapsedRoots((prev) => {
      const next = new Set(prev);
      if (next.has(rootId)) next.delete(rootId);
      else next.add(rootId);
      return next;
    });
  }, []);

  // Compute highlighted path (ancestors + descendants on hover, or signal filter).
  const highlight = useMemo(() => {
    if (hoveredId) {
      const nodes = new Set<string>([hoveredId]);
      const edges = new Set<string>();
      const parents = new Map<string, Array<{ id: string; edgeId: string }>>();
      const children = new Map<string, Array<{ id: string; edgeId: string }>>();
      for (const e of layout.edges) {
        if (e.kind === 'transitive') continue;
        const ps = parents.get(e.to) ?? [];
        ps.push({ id: e.from, edgeId: e.id });
        parents.set(e.to, ps);
        const cs = children.get(e.from) ?? [];
        cs.push({ id: e.to, edgeId: e.id });
        children.set(e.from, cs);
      }
      const upQ = [hoveredId];
      while (upQ.length > 0) {
        const cur = upQ.pop()!;
        for (const p of parents.get(cur) ?? []) {
          edges.add(p.edgeId);
          if (!nodes.has(p.id)) {
            nodes.add(p.id);
            upQ.push(p.id);
          }
        }
      }
      const downQ = [hoveredId];
      while (downQ.length > 0) {
        const cur = downQ.pop()!;
        for (const c of children.get(cur) ?? []) {
          edges.add(c.edgeId);
          if (!nodes.has(c.id)) {
            nodes.add(c.id);
            downQ.push(c.id);
          }
        }
      }
      return { active: true, nodes, edges };
    }
    if (signalFilter === 'merges') {
      const nodes = new Set<string>(layout.stats.mergeNodeIds);
      const edges = new Set<string>();
      for (const e of layout.edges) {
        if (e.kind === 'cross' || nodes.has(e.to)) {
          edges.add(e.id);
          nodes.add(e.from);
          nodes.add(e.to);
        }
      }
      return { active: nodes.size > 0, nodes, edges };
    }
    if (signalFilter === 'cycles') {
      const nodes = new Set<string>(layout.stats.cycleNodeIds);
      const edges = new Set<string>(layout.edges.filter((e) => e.kind === 'cycle').map((e) => e.id));
      return { active: nodes.size > 0, nodes, edges };
    }
    return { active: false, nodes: new Set<string>(), edges: new Set<string>() };
  }, [hoveredId, signalFilter, layout]);

  // Build stems connecting Task Root card to each root ticket node (comb routing if root fan wrapped).
  const rootStems = useMemo(() => {
    const rootNodes = layout.nodes.filter((n) => n.isRoot);
    if (rootNodes.length === 0) return [];
    const minRootY = Math.min(...rootNodes.map((n) => n.y));
    const minRootX = Math.min(...rootNodes.map((n) => n.x)) + graphOffsetX;
    const topBusY = rootBottomY + Math.max(16, (graphOffsetY + minRootY - rootBottomY) * 0.5);
    const gutterX = minRootX - 14;

    return rootNodes.map((n) => {
      const tx = n.x + graphOffsetX + n.width / 2;
      const ty = n.y + graphOffsetY;
      let d: string;
      if (n.y > minRootY + 6) {
        const rowBusY = ty - 13;
        d = `M ${rootBottomX} ${rootBottomY} L ${rootBottomX} ${topBusY} L ${gutterX} ${topBusY} L ${gutterX} ${rowBusY} L ${tx} ${rowBusY} L ${tx} ${ty}`;
      } else {
        const dy = Math.max(18, (ty - rootBottomY) * 0.55);
        d = `M ${rootBottomX} ${rootBottomY} C ${rootBottomX} ${rootBottomY + dy}, ${tx} ${ty - dy}, ${tx} ${ty}`;
      }
      return { targetId: n.id, d };
    });
  }, [layout.nodes, graphOffsetX, graphOffsetY, rootBottomX, rootBottomY]);

  const taskClientActivity = useMemo(() => resolveTaskClientActivity(task), [task]);

  return (
    <div className="tree-shell">
      <div className="tree-toolbar">
        <div className="tree-legend">
          <span className="edge-leg">
            <svg width="24" height="10" aria-hidden="true">
              <line x1="1" y1="5" x2="23" y2="5" stroke="#4fc9c0" strokeWidth="2.2" />
            </svg>
            Tree branch
          </span>
          <span className="edge-leg">
            <svg width="24" height="10" aria-hidden="true">
              <line x1="1" y1="5" x2="23" y2="5" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 3" />
            </svg>
            Cross-link (2+ parents)
          </span>
          <span className="edge-leg">
            <svg width="24" height="10" aria-hidden="true">
              <line x1="1" y1="5" x2="23" y2="5" stroke="#fb7185" strokeWidth="2.2" strokeDasharray="3 2" />
            </svg>
            Cycle / forward
          </span>
        </div>
        <div className="tree-controls">
          <label className="tree-toggle">
            <input type="checkbox" checked={showTransitive} onChange={(e) => setShowTransitive(e.target.checked)} />
            <span>
              Transitive links
              {layout.stats.transitiveEdgeCount > 0 ? ` (${layout.stats.transitiveEdgeCount})` : ''}
            </span>
          </label>
          {collapsedRoots.size > 0 && (
            <button type="button" className="btn ghost tree-btn" onClick={() => setCollapsedRoots(new Set())}>
              Expand all ({collapsedRoots.size})
            </button>
          )}
        </div>
      </div>

      <div
        ref={viewportRef}
        className={dragging ? 'tree-viewport is-dragging' : 'tree-viewport'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          className="tree-stage"
          style={{
            width: canvasWidth,
            height: canvasHeight,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
        >
          <svg className="tree-edges" width={canvasWidth} height={canvasHeight} aria-hidden="true">
            <defs>
              <marker id="gf-arr-tree" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#4b6169" />
              </marker>
              <marker id="gf-arr-hi" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#4fc9c0" />
              </marker>
              <marker id="gf-arr-cross" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#f59e0b" />
              </marker>
              <marker id="gf-arr-cycle" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#fb7185" />
              </marker>
            </defs>

            {rootStems.map((stem) => {
              const isHi = highlight.active && highlight.nodes.has(stem.targetId);
              const isDim = highlight.active && !isHi;
              return (
                <path
                  key={`root->${stem.targetId}`}
                  d={stem.d}
                  className={`edge-path root-stem${isHi ? ' hi' : ''}${isDim ? ' dimmed' : ''}`}
                  markerEnd={isHi ? 'url(#gf-arr-hi)' : 'url(#gf-arr-tree)'}
                />
              );
            })}

            <g transform={`translate(${graphOffsetX}, ${graphOffsetY})`}>
              {layout.edges.map((edge) => {
                const isHi = highlight.active && highlight.edges.has(edge.id);
                const isDim = highlight.active && !isHi;
                const marker =
                  edge.kind === 'cycle'
                    ? 'url(#gf-arr-cycle)'
                    : edge.kind === 'cross'
                      ? 'url(#gf-arr-cross)'
                      : edge.kind === 'transitive'
                        ? undefined
                        : isHi
                          ? 'url(#gf-arr-hi)'
                          : 'url(#gf-arr-tree)';
                return (
                  <g key={edge.id}>
                    <path
                      d={edge.path}
                      className={`edge-path ${edge.kind}${isHi ? ' hi' : ''}${isDim ? ' dimmed' : ''}`}
                      markerEnd={marker}
                    />
                    {edge.kind === 'cycle' && edge.labelPos && (
                      <text
                        x={edge.labelPos.x}
                        y={edge.labelPos.y}
                        className={`cycle-label${isDim ? ' dimmed' : ''}`}
                        dominantBaseline="middle"
                      >
                        &#x21BB; cycle
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>

          <div
            ref={rootCardRef}
            className="task-root"
            data-age={ageStep(task.state, task.updatedAt, now)}
            data-st={task.state}
            style={{ left: rootCardX, top: ROOT_TOP, width: rootCardWidth }}
          >
            <div className="tr-top">
              <StateIcon state={task.state} size={18} title={task.state} />
              <span className="num">#{task.id}</span>
              <span className="tr-title">{task.title}</span>
              <StatePill state={task.state} iconSize={13} />
              {task.externalId && <span className="ext">{task.externalId}</span>}
              <ClientIndicator
                activity={taskClientActivity}
                size={14}
                title={`Task #${task.id}`}
                subtitle={task.state}
                className="tr-cli"
              />
            </div>
            <div className="tr-stats">
              <span className="stat-pill">
                {tickets.length} {tickets.length === 1 ? 'ticket' : 'tickets'}
              </span>
              {stateCounts.map(({ state, count }) => (
                <span key={state} className="stat-pill">
                  <StateIcon state={state} size={12} />
                  <span>
                    {state} {count}
                  </span>
                </span>
              ))}
              {layout.stats.mergeNodeCount > 0 && (
                <button
                  type="button"
                  className={`stat-pill sig-warn${signalFilter === 'merges' ? ' active-sig' : ''}`}
                  title="Highlight cross-merged tickets (2+ direct parents)"
                  onClick={() => setSignalFilter((cur) => (cur === 'merges' ? null : 'merges'))}
                >
                  &#x2442; {layout.stats.mergeNodeCount} {layout.stats.mergeNodeCount === 1 ? 'merge' : 'merges'}
                </button>
              )}
              {layout.stats.cycleEdgeCount > 0 && (
                <button
                  type="button"
                  className={`stat-pill sig-cyc${signalFilter === 'cycles' ? ' active-sig' : ''}`}
                  title="Highlight cycle / forward-reference tickets"
                  onClick={() => setSignalFilter((cur) => (cur === 'cycles' ? null : 'cycles'))}
                >
                  &#x21BB; {layout.stats.cycleEdgeCount} {layout.stats.cycleEdgeCount === 1 ? 'cycle' : 'cycles'}
                </button>
              )}
            </div>
          </div>

          {tickets.length === 0 ? (
            <div className="tree-empty" style={{ top: graphOffsetY, width: canvasWidth }}>
              No tickets in task #{task.id} yet.
            </div>
          ) : (
            layout.nodes.map((node) => {
              const ticket = ticketById.get(node.id);
              if (!ticket) return null;
              const isDim = highlight.active && !highlight.nodes.has(node.id);
              const extRefs = externalRefsByTicket.get(node.id) ?? [];
              const ticketActivity = resolveTicketClientActivity(ticket);
              const hasBadges = node.isMerge || node.hasCycle || node.collapsibleDoneCount > 0 || extRefs.length > 0;
              const hasClient = ticketActivity.leadClient !== null;
              const classNames = ['tree-node', 'node-card'];
              if (node.hasCycle) classNames.push('warn-cycle');
              if (node.isMerge) classNames.push('warn-merge');
              if (isDim) classNames.push('dimmed');

              return (
                <div
                  key={node.id}
                  className={classNames.join(' ')}
                  data-role={ticket.role}
                  data-age={ageStep(ticket.state, ticket.updatedAt, now)}
                  data-st={ticket.state}
                  role={onOpenTicket ? 'button' : undefined}
                  tabIndex={onOpenTicket ? 0 : undefined}
                  style={{
                    left: node.x + graphOffsetX,
                    top: node.y + graphOffsetY,
                    width: node.width,
                    height: node.height,
                  }}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId((cur) => (cur === node.id ? null : cur))}
                  onClick={() => onOpenTicket?.(ticket)}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (onOpenTicket && (event.key === 'Enter' || event.key === ' ')) {
                      event.preventDefault();
                      onOpenTicket(ticket);
                    }
                  }}
                >
                  <div className="n-top">
                    <StateIcon state={ticket.state} size={15} title={ticket.state} />
                    <span className="n-id">{ticket.ticketId}</span>
                    <span className="card-role">
                      <RolePlate role={ticket.role} />
                    </span>
                  </div>
                  <div className="n-title" title={ticket.name}>
                    {ticket.name}
                  </div>
                  {ticket.outcome ? (
                    <div className="n-out" title={ticket.outcome}>
                      {ticket.outcome}
                    </div>
                  ) : (
                    isOpenTicket(ticket) && (
                      <div className="n-out">in state {formatAge(ticket.updatedAt, now)}</div>
                    )
                  )}
                  {(hasBadges || hasClient) && (
                    <div className="n-foot">
                      {hasBadges ? (
                        <div className="n-badges">
                          {node.isMerge && (
                            <span className="chip warn" title={`Direct parents: ${node.directParentIds.join(', ')}`}>
                              &#x2442; {node.directParentIds.length}
                            </span>
                          )}
                          {node.hasCycle && (
                            <span className="chip cyc" title="Forward / cycle mention detected">
                              &#x21BB; cycle
                            </span>
                          )}
                          {node.collapsibleDoneCount > 0 && (
                            <button
                              type="button"
                              className={`chip branch-btn${node.collapsedCount > 0 ? ' is-collapsed' : ''}`}
                              title={
                                node.collapsedCount > 0
                                  ? `Expand ${node.collapsedCount} hidden DONE tickets`
                                  : `Collapse ${node.collapsibleDoneCount} DONE tickets below`
                              }
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleCollapseBranch(node.id);
                              }}
                            >
                              {node.collapsedCount > 0 ? `\u25b8 +${node.collapsedCount} DONE` : `\u25be \u2212${node.collapsibleDoneCount} DONE`}
                            </button>
                          )}
                          {extRefs.slice(0, 2).map((ref) => {
                            const targetTaskLabel = ref.target?.taskId !== null && ref.target?.taskId !== undefined ? `#${ref.target.taskId}: ` : '';
                            const arrow = ref.direction === 'out' ? '\u2197' : '\u2199';
                            const label = `${arrow} ${targetTaskLabel}${ref.ticketId}`;
                            return (
                              <button
                                key={ref.ticketId}
                                type="button"
                                className="chip ext-link"
                                disabled={!ref.target || !onOpenTicket}
                                title={
                                  ref.target
                                    ? `${ref.ticketId} \u00b7 ${ref.target.role} \u00b7 ${ref.target.name} (${ref.target.state})`
                                    : `External ticket ${ref.ticketId}`
                                }
                                onClick={(event) => {
                                  event.stopPropagation();
                                  if (ref.target) onOpenTicket?.(ref.target);
                                }}
                              >
                                {label}
                              </button>
                            );
                          })}
                          {extRefs.length > 2 && <span className="chip">+{extRefs.length - 2} ext</span>}
                        </div>
                      ) : (
                        <span />
                      )}
                      <ClientIndicator
                        activity={ticketActivity}
                        size={13}
                        title={`Ticket ${ticket.ticketId}`}
                        subtitle={ticket.role}
                        className="n-cli"
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="tree-zoom-bar" role="group" aria-label="Zoom controls">
          <button type="button" className="btn ghost tree-btn" title="Zoom out" onClick={() => zoomAt(1 / 1.2)}>
            &minus;
          </button>
          <button type="button" className="btn ghost tree-btn" title="Reset to 100%" onClick={resetZoom}>
            {Math.round(view.scale * 100)}%
          </button>
          <button type="button" className="btn ghost tree-btn" title="Zoom in" onClick={() => zoomAt(1.2)}>
            +
          </button>
          <button
            type="button"
            className="btn ghost tree-btn"
            title="Fit graph to view"
            onClick={() => {
              userAdjustedViewRef.current = true;
              if (fitToViewport()) {
                fittedStateRef.current = { taskId: task.id, rootHeight };
              }
            }}
          >
            Fit
          </button>
        </div>
      </div>
    </div>
  );
}
