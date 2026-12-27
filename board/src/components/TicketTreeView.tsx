import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { formatAge } from '../age';
import { resolveTicketClientActivity } from '../clientActivity';
import { addFolder, applyCardOffsets, branchIds, startCardDrag, ticketNumber, type CardOffsets, type TicketLayoutResult } from '../layout/ticketLayout';
import { isOpenTicket, shortTicketNumber, showsBlockedMark, type BoardTicket, type TaskState, type TicketLink } from '../model';
import { ClientIndicator } from './ClientIndicator';
import type { DocumentTab } from './Markdown';
import { ReportBadges } from './ReportBadges';
import { RolePlate } from './RolePlate';
import { StateIcon } from './StateIcon';
import { TaskFolder } from './TaskFolder';
import {
  computeFitView,
  computeInitialView,
  computeZoomScale,
  isMiniScale,
  type TreeViewMetrics,
  type ViewTransform,
} from './treeViewportMath';

export type SignalFilter = null | 'cycles';

/** A press on a card becomes a drag after this many screen pixels. */
const CARD_DRAG_THRESHOLD = 4;

interface TicketTreeViewProps {
  /** The task whose tickets these are: its folder stands above them. */
  taskId: number;
  taskTitle: string;
  taskState: TaskState;
  tickets: BoardTicket[];
  /** All links from the board snapshot, including cross-task references. */
  links: readonly TicketLink[];
  layout: TicketLayoutResult;
  cardOffsets: CardOffsets;
  onCardOffsetsChange: (offsets: CardOffsets) => void;
  allTicketsById?: ReadonlyMap<string, BoardTicket>;
  now: string;
  onOpenTicket?: (ticket: BoardTicket, initialTab?: DocumentTab) => void;
  fullScreen: boolean;
  signalFilter: SignalFilter;
}

interface ExternalRef {
  ticketId: string;
  direction: 'in' | 'out';
  target?: BoardTicket;
}

// How many cross-task chips a collapsed card shows before the button that shows the rest.
const SHOWN_REFS = 4;

export function TicketTreeView({
  taskId,
  taskTitle,
  taskState,
  tickets,
  links,
  layout: ticketLayout,
  cardOffsets,
  onCardOffsetsChange,
  allTicketsById,
  now,
  onOpenTicket,
  fullScreen,
  signalFilter,
}: TicketTreeViewProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  // Cards that show all their cross-task chips; kept while the page is open.
  const [expandedCards, setExpandedCards] = useState<ReadonlySet<string>>(new Set<string>());
  const toggleExpanded = (cardId: string) =>
    setExpandedCards((cur) => {
      const next = new Set(cur);
      if (!next.delete(cardId)) next.add(cardId);
      return next;
    });
  const ticketById = useMemo(() => new Map<string, BoardTicket>(tickets.map((t) => [t.ticketId, t])), [tickets]);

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

  const folderId = `folder:${taskId}`;
  const autoLayout = useMemo(() => addFolder(ticketLayout, folderId), [ticketLayout, folderId]);
  const layout = useMemo(() => applyCardOffsets(autoLayout, cardOffsets), [autoLayout, cardOffsets]);
  const { width: canvasWidth, height: canvasHeight } = layout;

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState<ViewTransform>({ x: 0, y: 0, scale: 1 });
  const [dragging, setDragging] = useState(false);
  const dragOriginRef = useRef<{ pointerId: number; startX: number; startY: number; viewX: number; viewY: number } | null>(null);
  const cardDragRef = useRef<{
    pointerId: number;
    cardId: string;
    withBranch: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    /** The pointer shift since the start in canvas units. */
    dx: number;
    dy: number;
    moved: boolean;
    move: (dx: number, dy: number) => CardOffsets;
  } | null>(null);
  const [draggedCard, setDraggedCard] = useState<{ id: string; withBranch: boolean } | null>(null);
  const [shiftHeld, setShiftHeld] = useState(false);
  /** The running series of clicks began on a button of a card: a double click made of it opens nothing. */
  const pressedButtonRef = useRef(false);
  const fittedFullScreenRef = useRef<boolean | null>(null);
  const mini = isMiniScale(view.scale);

  const applyViewportFit = useCallback(
    (compute: (metrics: TreeViewMetrics) => ViewTransform): boolean => {
      const vp = viewportRef.current;
      if (!vp) return false;
      const rect = vp.getBoundingClientRect();
      const viewportWidth = vp.clientWidth || rect.width;
      const viewportHeight = vp.clientHeight || rect.height;
      if (viewportWidth <= 0 || viewportHeight <= 0) return false;
      setView(compute({ viewportWidth, viewportHeight, canvasWidth, canvasHeight }));
      return true;
    },
    [canvasWidth, canvasHeight],
  );

  // Fit on mount and when entering or leaving full screen. Graph updates keep the current view.
  useLayoutEffect(() => {
    if (fittedFullScreenRef.current === fullScreen) return;
    if (applyViewportFit(fullScreen ? computeFitView : computeInitialView)) {
      fittedFullScreenRef.current = fullScreen;
    }
  }, [fullScreen, applyViewportFit]);

  const zoomAt = useCallback((factor: number, clientX?: number, clientY?: number) => {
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
    const vp = viewportRef.current;
    const width = vp ? (vp.clientWidth || vp.getBoundingClientRect().width) : canvasWidth;
    setView({ x: Math.round((width - canvasWidth) / 2), y: 0, scale: 1 });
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

  // `Shift` shows what a drag would take. A pointer move tells it too: the key may have gone down in another window.
  useEffect(() => {
    const read = (event: KeyboardEvent | PointerEvent) => setShiftHeld(event.shiftKey);
    const drop = () => setShiftHeld(false);
    const events = ['keydown', 'keyup', 'pointermove'] as const;
    for (const name of events) window.addEventListener(name, read);
    window.addEventListener('blur', drop);
    return () => {
      for (const name of events) window.removeEventListener(name, read);
      window.removeEventListener('blur', drop);
    };
  }, []);

  const onCardPointerDown = (event: ReactPointerEvent<HTMLDivElement>, cardId: string) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button, a, input, label')) return;
    cardDragRef.current = {
      pointerId: event.pointerId,
      cardId,
      withBranch: event.shiftKey,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      dx: 0,
      dy: 0,
      moved: false,
      move: startCardDrag(autoLayout, cardOffsets, cardId, event.shiftKey),
    };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('.tree-node, button, a, input, label')) return;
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
    const card = cardDragRef.current;
    if (card && card.pointerId === event.pointerId) {
      // The button was released where the viewport did not hear it, before the drag had started.
      if (event.buttons === 0) {
        endCardDrag();
        return;
      }
      if (!card.moved) {
        if (Math.hypot(event.clientX - card.startX, event.clientY - card.startY) <= CARD_DRAG_THRESHOLD) return;
        card.moved = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDraggedCard({ id: card.cardId, withBranch: card.withBranch });
      }
      card.dx += (event.clientX - card.lastX) / view.scale;
      card.dy += (event.clientY - card.lastY) / view.scale;
      card.lastX = event.clientX;
      card.lastY = event.clientY;
      onCardOffsetsChange(card.move(card.dx, card.dy));
      return;
    }
    const origin = dragOriginRef.current;
    if (!origin || origin.pointerId !== event.pointerId) return;
    const dx = event.clientX - origin.startX;
    const dy = event.clientY - origin.startY;
    setView((prev) => ({
      ...prev,
      x: origin.viewX + dx,
      y: origin.viewY + dy,
    }));
  };

  const endCardDrag = () => {
    cardDragRef.current = null;
    setDraggedCard(null);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (cardDragRef.current?.pointerId === event.pointerId) endCardDrag();
    const origin = dragOriginRef.current;
    if (!origin || origin.pointerId !== event.pointerId) return;
    dragOriginRef.current = null;
    setDragging(false);
  };

  // Compute highlighted path (ancestors + descendants on hover, or signal filter).
  // While a card is dragged, the pointer is captured and the highlight stays on that card.
  const focusId = draggedCard?.id ?? hoveredId;
  const branchFocus = draggedCard?.withBranch ?? shiftHeld;
  // What a branch drag takes: framed on its own, with nothing else dimmed.
  const branch = useMemo(() => {
    if (!branchFocus || !focusId || !layout.nodes.some((node) => node.id === focusId)) return null;
    const nodes = branchIds(layout.nodes, focusId);
    const edges = new Set(
      layout.edges.filter((e) => nodes.has(e.from) && nodes.has(e.to)).map((e) => e.id),
    );
    return { nodes, edges };
  }, [branchFocus, focusId, layout]);

  const highlight = useMemo(() => {
    if (branch) return { active: false, nodes: new Set<string>(), edges: new Set<string>() };
    // The folder dims nothing, and no path goes through it: its lines fade with the rest of the tree.
    if (focusId && ticketById.has(focusId)) {
      const nodes = new Set<string>([focusId]);
      const edges = new Set<string>();
      const parents = new Map<string, Array<{ id: string; edgeId: string }>>();
      const children = new Map<string, Array<{ id: string; edgeId: string }>>();
      for (const e of layout.edges) {
        if (e.kind === 'folder') continue;
        const ps = parents.get(e.to) ?? [];
        ps.push({ id: e.from, edgeId: e.id });
        parents.set(e.to, ps);
        const cs = children.get(e.from) ?? [];
        cs.push({ id: e.to, edgeId: e.id });
        children.set(e.from, cs);
      }
      const upQ = [focusId];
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
      const downQ = [focusId];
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
    if (signalFilter === 'cycles') {
      const nodes = new Set<string>(layout.stats.cycleNodeIds);
      const edges = new Set<string>(layout.edges.filter((e) => e.kind === 'cycle').map((e) => e.id));
      return { active: nodes.size > 0, nodes, edges };
    }
    return { active: false, nodes: new Set<string>(), edges: new Set<string>() };
  }, [branch, focusId, signalFilter, layout, ticketById]);

  return (
    <div className="tree-shell">
      <div className="tree-toolbar">
        <div className="tree-legend">
          <span className="edge-leg">
            <svg width="24" height="10" aria-hidden="true">
              <line x1="1" y1="5" x2="23" y2="5" stroke="var(--edge-tree)" strokeWidth="2.2" />
            </svg>
            Tree branch
          </span>
          <span className="edge-leg">
            <svg width="24" height="10" aria-hidden="true">
              <line x1="1" y1="5" x2="23" y2="5" stroke="#8da2d6" strokeWidth="1.8" strokeDasharray="7 3" />
            </svg>
            Forward link
          </span>
          <span className="edge-leg">
            <svg width="24" height="10" aria-hidden="true">
              <line x1="1" y1="5" x2="23" y2="5" stroke="#fb7185" strokeWidth="2.2" strokeDasharray="3 2" />
            </svg>
            Cycle (mutual dependency)
          </span>
        </div>
      </div>

      <div
        ref={viewportRef}
        className={dragging || draggedCard !== null ? 'tree-viewport is-dragging' : 'tree-viewport'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          className={mini ? 'tree-stage mini' : 'tree-stage'}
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
              <marker id="gf-arr-cycle" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#fb7185" />
              </marker>
              <marker id="gf-arr-branch" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 1 1.5 L 9 5 L 1 8.5 z" />
              </marker>
              <marker id="gf-arr-forward" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#8da2d6" />
              </marker>
            </defs>

            {layout.edges.map((edge) => {
              const isHi = highlight.active && highlight.edges.has(edge.id);
              const isDim = highlight.active && !isHi;
              const inBranch = branch?.edges.has(edge.id) ?? false;
              const marker = edge.kind === 'folder'
                ? undefined
                : inBranch
                ? 'url(#gf-arr-branch)'
                : edge.kind === 'cycle'
                  ? 'url(#gf-arr-cycle)'
                  : edge.kind === 'forward'
                    ? 'url(#gf-arr-forward)'
                    : isHi
                        ? 'url(#gf-arr-hi)'
                        : 'url(#gf-arr-tree)';
              return (
                <g key={edge.id}>
                  <path
                    d={edge.path}
                    className={`edge-path ${edge.kind}${isHi ? ' hi' : ''}${isDim ? ' dimmed' : ''}${inBranch ? ' branch' : ''}`}
                    markerEnd={marker}
                  />
                </g>
              );
            })}
            {layout.edges.map((edge) =>
              edge.labelPos ? (
                <text
                  key={edge.id}
                  x={edge.labelPos.x}
                  y={edge.labelPos.y}
                  className={`arc-label ${edge.kind}${highlight.active && !highlight.edges.has(edge.id) ? ' dimmed' : ''}`}
                  dominantBaseline="middle"
                >
                  &#x21BB; cycle
                </text>
              ) : null,
            )}
          </svg>

          {layout.nodes.map((node) => {
            if (node.id === folderId) {
              const folderClasses = ['tree-node', 'node-folder'];
              if (mini) folderClasses.push('mini');
              if (branch?.nodes.has(node.id)) folderClasses.push('in-branch');
              if (node.id === draggedCard?.id) folderClasses.push('dragged');
              return (
                <div
                  key={node.id}
                  className={folderClasses.join(' ')}
                  title={`#${taskId} ${taskTitle}`}
                  style={{ left: node.x, top: node.y, width: node.width, height: node.height }}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId((cur) => (cur === node.id ? null : cur))}
                  onPointerDown={(event) => onCardPointerDown(event, node.id)}
                  onMouseDown={(event) => {
                    if (event.shiftKey) event.preventDefault();
                  }}
                >
                  <TaskFolder taskId={taskId} title={taskTitle} state={taskState} width={node.width} height={node.height} mini={mini} />
                </div>
              );
            }
            const ticket = ticketById.get(node.id);
            if (!ticket) return null;
            const isDim = highlight.active && !highlight.nodes.has(node.id);
            const extRefs = externalRefsByTicket.get(node.id) ?? [];
            const ticketActivity = resolveTicketClientActivity(ticket);
            const hasBadges = node.hasCycle || extRefs.length > 0;
            const hasClient = ticketActivity.leadClient !== null;
            const hiddenRefs = Math.max(0, extRefs.length - SHOWN_REFS);
            const expanded = !mini && hiddenRefs > 0 && expandedCards.has(node.id);
            const moreLabel = expanded ? `Hide ${hiddenRefs} more` : `Show ${hiddenRefs} more`;
            const refChip = (ref: ExternalRef) => {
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
            };
            const classNames = ['tree-node', mini ? 'node-mini' : 'node-card'];
            if (node.hasCycle) classNames.push('warn-cycle');
            if (isDim) classNames.push('dimmed');
            if (branch?.nodes.has(node.id)) classNames.push('in-branch');
            if (node.id === draggedCard?.id) classNames.push('dragged');
            if (expanded) classNames.push('expanded');

            return (
              <div
                key={node.id}
                className={classNames.join(' ')}
                data-role={ticket.role}
                data-st={ticket.state}
                title={mini ? `${ticket.ticketId} \u00b7 ${ticket.state} \u00b7 ${ticket.role} \u00b7 ${ticket.name}` : undefined}
                role={onOpenTicket ? 'button' : undefined}
                tabIndex={onOpenTicket ? 0 : undefined}
                style={{
                  left: node.x,
                  top: node.y,
                  width: node.width,
                  // An expanded card grows down over its neighbours, never below its own size.
                  ...(expanded ? { minHeight: node.height } : { height: node.height }),
                }}
                onMouseEnter={() => setHoveredId(node.id)}
                onMouseLeave={() => setHoveredId((cur) => (cur === node.id ? null : cur))}
                onPointerDown={(event) => onCardPointerDown(event, node.id)}
                onMouseDown={(event) => {
                  // `detail` counts the presses of one series: a button may move from under the second one.
                  if (event.detail <= 1) pressedButtonRef.current = false;
                  if ((event.target as HTMLElement).closest('button')) pressedButtonRef.current = true;
                  // A `Shift` press would stretch the text selection of the page up to the card.
                  if (event.shiftKey) event.preventDefault();
                }}
                onDoubleClick={(event) => {
                  if (!event.shiftKey && !pressedButtonRef.current) onOpenTicket?.(ticket);
                }}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  if (onOpenTicket && (event.key === 'Enter' || event.key === ' ')) {
                    event.preventDefault();
                    onOpenTicket(ticket);
                  }
                }}
              >
                {mini ? (
                  <>
                    <span className="mini-num">{shortTicketNumber(ticket.ticketId)}</span>
                    {showsBlockedMark(taskState, ticket) && (
                      <svg className="mini-blocked" viewBox="0 0 60 60" aria-hidden="true">
                        <path d="M0 0H41a19 19 0 0 1 19 19V60Z" />
                      </svg>
                    )}
                  </>
                ) : (
                  <>
                    <div className="n-top">
                      <StateIcon state={ticket.state} size={15} title={ticket.state} />
                      <span className="n-id">{ticket.ticketId}</span>
                      <ReportBadges ticket={ticket} taskState={taskState} />
                      <span className="card-role">
                        <RolePlate role={ticket.role} />
                      </span>
                    </div>
                    <div className="n-title" title={ticket.name}>
                      {ticket.name}
                    </div>
                    <div className="n-out-box">
                      {ticket.outcome ? (
                        <div className="n-out" title={ticket.outcome}>
                          {ticket.outcome}
                        </div>
                      ) : (
                        isOpenTicket(ticket) && (
                          <div className="n-out">in state {formatAge(ticket.updatedAt, now)}</div>
                        )
                      )}
                    </div>
                    {(hasBadges || hasClient) && (
                      <div className="n-foot">
                        {hasBadges ? (
                          <div className="n-badges">
                            {node.hasCycle && (
                              <span className="chip cyc" title="Mutual dependency: the tickets name each other in RequiredReads">
                                &#x21BB; cycle
                              </span>
                            )}
                            {extRefs.slice(0, SHOWN_REFS).map(refChip)}
                            {hiddenRefs > 0 && (
                              <button
                                type="button"
                                className="chip more"
                                aria-expanded={expanded}
                                aria-label={moreLabel}
                                title={moreLabel}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  toggleExpanded(node.id);
                                }}
                              >
                                {'\u22ef'}
                              </button>
                            )}
                            {expanded && extRefs.slice(SHOWN_REFS).map(refChip)}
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
                  </>
                )}
              </div>
            );
          })}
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
            onClick={() => applyViewportFit(computeFitView)}
          >
            Fit
          </button>
          <button
            type="button"
            className="btn ghost tree-btn"
            title="Put the dragged cards back"
            // Without a moved card the layout is the automatic one itself.
            disabled={layout === autoLayout}
            onClick={() => onCardOffsetsChange(new Map())}
          >
            Reset Layout
          </button>
        </div>
      </div>
    </div>
  );
}
