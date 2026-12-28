import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { ageStep, formatAge } from '../age';
import { resolveTicketClientActivity } from '../clientActivity';
import { drawAllLinks, type AddedLinks } from '../layout/allLinks';
import { NO_DRAGS, type Drags } from '../layout/regrow';
import { nearestEdge, pathPoints } from '../layout/edgeHit';
import { applyCardOffsets, branchIds, dragCards, hiddenLinks, straightTips, ticketNumber, type CardOffsets, type TicketLayoutResult } from '../layout/ticketLayout';
import {
  addWalk,
  closeTask,
  folderIdOf,
  hasShift,
  placeAnew,
  pressChip,
  walkLinks,
  type Walk,
} from '../layout/walk';
import { isOpenTicket, shortTicketNumber, showsBlockedMark, type BoardTask, type BoardTicket, type TaskState, type TicketLink } from '../model';
import { useBalloon, type BalloonSubject } from './Balloon';
import { lineInSight } from './balloonPlace';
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
  revealRect,
  type TreeViewMetrics,
  type ViewTransform,
} from './treeViewportMath';

export type SignalFilter = null | 'cycles';

/** A press on a card becomes a drag after this many screen pixels. */
const CARD_DRAG_THRESHOLD = 4;

/** How near to a line, in screen pixels, the pointer finds it. */
const LINE_REACH = 8;

/** The line whose balloon is open, in screen pixels. */
const TOLD_LINE_WIDTH = 3.4;

/** The bottom of the viewport taken by the zoom buttons. */
const ZOOM_BAR_ROOM = 56;

interface TicketTreeViewProps {
  taskId: number;
  /** The state of the task whose tickets these are. */
  taskState: TaskState;
  tickets: BoardTicket[];
  /** Every task of the board, for the folders of the called tickets. */
  tasksById: ReadonlyMap<number, BoardTask>;
  /** All links from the board snapshot, including cross-task references. */
  links: readonly TicketLink[];
  layout: TicketLayoutResult;
  drags: Drags;
  onDragsChange: (drags: Drags) => void;
  /** The tickets of other tasks called by the chips. */
  walk: Walk;
  onWalkChange: (walk: Walk) => void;
  allTicketsById?: ReadonlyMap<string, BoardTicket>;
  now: string;
  onOpenTicket?: (ticket: BoardTicket, initialTab?: DocumentTab) => void;
  /** A double click on the folder of another task. */
  onEnterTask?: (taskId: number) => void;
  fullScreen: boolean;
  /** Every link has an arrow of its own, also one that repeats a path. */
  showAllLinks: boolean;
  signalFilter: SignalFilter;
  /** Tells whether a card is in the visible part of the canvas; `null` while the tree is not drawn. */
  isSeenRef: RefObject<IsSeen | null>;
}

export type IsSeen = (rect: { x: number; y: number; width: number; height: number }) => boolean;

interface ExternalRef {
  ticketId: string;
  direction: 'in' | 'out';
  target?: BoardTicket;
}

// How many cross-task chips a collapsed card shows before the button that shows the rest.
const SHOWN_REFS = 4;

export function TicketTreeView({
  taskId,
  taskState,
  tickets,
  tasksById,
  links,
  layout: autoLayout,
  drags,
  onDragsChange,
  walk,
  onWalkChange,
  allTicketsById,
  now,
  onOpenTicket,
  onEnterTask,
  fullScreen,
  showAllLinks,
  signalFilter,
  isSeenRef,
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
  const ownIds = useMemo(() => new Set(tickets.map((t) => t.ticketId)), [tickets]);
  // Every ticket on the canvas: those of the task and those called from other tasks.
  const ticketById = useMemo(() => {
    const map = new Map<string, BoardTicket>(tickets.map((t) => [t.ticketId, t]));
    for (const { id } of walk.tickets) {
      const ticket = allTicketsById?.get(id);
      if (ticket) map.set(id, ticket);
    }
    return map;
  }, [tickets, walk.tickets, allTicketsById]);

  // Cross-task mentions displayed as external chips on each ticket card.
  const externalRefsByTicket = useMemo(() => {
    const map = new Map<string, ExternalRef[]>();
    const seen = new Map<string, Set<string>>();
    const taskOf = (id: string) => (ticketById.get(id) ?? allTicketsById?.get(id))?.taskId;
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
      if (taskOf(link.from) === taskOf(link.to)) continue;
      if (ticketById.has(link.from)) addRef(link.from, link.to, 'out');
      if (ticketById.has(link.to)) addRef(link.to, link.from, 'in');
    }
    for (const list of map.values()) {
      list.sort((a, b) => ticketNumber(a.ticketId) - ticketNumber(b.ticketId));
    }
    return map;
  }, [links, ticketById, allTicketsById]);

  const ownLayout = useMemo(() => applyCardOffsets(autoLayout, drags.offsets), [autoLayout, drags.offsets]);
  const calledLinks = useMemo(() => walkLinks([...ownIds], walk.tickets, links), [ownIds, walk.tickets, links]);
  // The picture only: the search of a place reads the lines as they are routed.
  const drawn = useMemo(() => straightTips(addWalk(ownLayout, walk, calledLinks)), [ownLayout, walk, calledLinks]);
  const [draggedCard, setDraggedCard] = useState<{ id: string; withBranch: boolean } | null>(null);
  const addedLinksRef = useRef<AddedLinks | null>(null);
  const layout = useMemo(
    () => (showAllLinks ? drawAllLinks(drawn, links, draggedCard !== null, addedLinksRef) : drawn),
    [drawn, links, draggedCard, showAllLinks],
  );
  // How many tickets each task has on the whole board, for the folders.
  const ticketCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const { taskId } of allTicketsById?.values() ?? []) counts.set(taskId, (counts.get(taskId) ?? 0) + 1);
    return counts;
  }, [allTicketsById]);
  const folderTasks = useMemo(
    () => new Map([...walk.folders.keys()].flatMap((id) => tasksById.get(id) ?? []).map((task) => [folderIdOf(task.id), task])),
    [walk.folders, tasksById],
  );
  // The lines of a folder stand for no link in a text.
  const linkLines = useMemo(() => layout.edges.filter((edge) => edge.kind !== 'folder'), [layout]);
  const hiddenByLine = useMemo(() => hiddenLinks(layout, links), [layout, links]);
  const balloon = useBalloon();
  /** The line the balloon tells about. */
  const [toldLine, setToldLine] = useState<string | null>(null);
  const restedLineRef = useRef<BalloonSubject | null>(null);
  const { left: canvasLeft, top: canvasTop, width: canvasWidth, height: canvasHeight } = layout;

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState<ViewTransform>({ x: 0, y: 0, scale: 1 });
  const [dragging, setDragging] = useState(false);
  const dragOriginRef = useRef<{ pointerId: number; startX: number; startY: number; viewX: number; viewY: number } | null>(null);
  const cardDragRef = useRef<{
    pointerId: number;
    cardId: string;
    withBranch: boolean;
    /** What the drag takes; a ticket that joins the branch on the way goes along. */
    ids: Set<string>;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    /** Where the card has to be to stay under the pointer. */
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const [shiftHeld, setShiftHeld] = useState(false);
  /**
   * The running series of clicks: the button it began on, and whether it touched any button. A button may move from under
   * the second click of a double one, or bring another thing there: that click then does nothing.
   */
  const clicksRef = useRef<{ first: Element | null; onButton: boolean }>({ first: null, onButton: false });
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
      setView(compute({ viewportWidth, viewportHeight, canvasLeft, canvasTop, canvasWidth, canvasHeight }));
      return true;
    },
    [canvasLeft, canvasTop, canvasWidth, canvasHeight],
  );

  // Fit on mount and when entering or leaving full screen. Graph updates keep the current view.
  useLayoutEffect(() => {
    if (fittedFullScreenRef.current === fullScreen) return;
    if (applyViewportFit(fullScreen ? computeFitView : computeInitialView)) {
      fittedFullScreenRef.current = fullScreen;
    }
  }, [fullScreen, applyViewportFit]);

  /** Set by a double click on a folder: where the viewport stood in the window, and a called card of that task. */
  const enteredRef = useRef<{ top: number; cardId: string } | null>(null);
  // In the next frame, before it is painted: by then the page is scrolled to the header of the new task, and the header has its height.
  useEffect(() => {
    const entered = enteredRef.current;
    enteredRef.current = null;
    if (!entered) return;
    const frame = requestAnimationFrame(() => {
      const vp = viewportRef.current;
      if (!vp) return;
      const dy = entered.top - vp.getBoundingClientRect().top;
      const card = layout.nodes.find((n) => n.id === entered.cardId);
      flushSync(() =>
        setView((prev) => {
          const next = { ...prev, y: prev.y + dy };
          return card ? revealRect(next, { width: vp.clientWidth, height: vp.clientHeight - ZOOM_BAR_ROOM }, card) : next;
        }),
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [taskId]);

  useLayoutEffect(() => {
    isSeenRef.current = ({ x, y, width, height }) => {
      const vp = viewportRef.current;
      if (!vp) return false;
      const [left, top] = [view.x + x * view.scale, view.y + y * view.scale];
      return left < vp.clientWidth && left + width * view.scale > 0 && top < vp.clientHeight && top + height * view.scale > 0;
    };
    return () => {
      isSeenRef.current = null;
    };
  }, [isSeenRef, view]);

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
    setView({ x: Math.round((width - canvasWidth) / 2 - canvasLeft), y: Math.round(-canvasTop), scale: 1 });
  }, [canvasLeft, canvasTop, canvasWidth]);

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
    const card = layout.nodes.find((n) => n.id === cardId)!;
    cardDragRef.current = {
      pointerId: event.pointerId,
      cardId,
      withBranch: event.shiftKey,
      ids: new Set([cardId]),
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      x: card.x,
      y: card.y,
      moved: false,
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
      card.x += (event.clientX - card.lastX) / view.scale;
      card.y += (event.clientY - card.lastY) / view.scale;
      card.lastX = event.clientX;
      card.lastY = event.clientY;
      // Taken from the canvas as it is now: a poll may have changed it since the last move.
      if (card.withBranch) for (const id of branchIds(layout.nodes, card.cardId)) card.ids.add(id);
      const drag = (offsets: CardOffsets) => dragCards(layout.nodes, offsets, card.ids, card.cardId, card);
      if (ownIds.has(card.cardId)) onDragsChange({ ...drags, offsets: drag(drags.offsets), byOwner: new Set([...drags.byOwner, ...card.ids]) });
      else onWalkChange({ ...walk, offsets: drag(walk.offsets) });
      return;
    }
    const origin = dragOriginRef.current;
    if (!origin) restOnLine(event);
    if (!origin || origin.pointerId !== event.pointerId) return;
    const dx = event.clientX - origin.startX;
    const dy = event.clientY - origin.startY;
    setView((prev) => ({
      ...prev,
      x: origin.viewX + dx,
      y: origin.viewY + dy,
    }));
  };

  const leaveLine = () => {
    if (restedLineRef.current) balloon.leave(restedLineRef.current);
    restedLineRef.current = null;
  };

  /** Lines are thin and lie under the cards, so the nearest one is found by its place, not by an element under the pointer. */
  const restOnLine = (event: ReactPointerEvent<HTMLDivElement>) => {
    const vp = event.currentTarget;
    const onField = event.buttons === 0 && !(event.target as HTMLElement).closest('.tree-node, .tree-zoom-bar, .tree-legend');
    const rect = vp.getBoundingClientRect();
    const point = { x: (event.clientX - rect.left - vp.clientLeft - view.x) / view.scale, y: (event.clientY - rect.top - vp.clientTop - view.y) / view.scale };
    const line = onField ? nearestEdge(linkLines, point, LINE_REACH / view.scale) : undefined;
    const rested = restedLineRef.current;
    if (rested && !(rested.kind === 'link' && rested.from === line?.from && rested.to === line.to)) leaveLine();
    if (!line) return;
    const subject: BalloonSubject = { kind: 'link', from: line.from, to: line.to, hidden: hiddenByLine.get(line.id) };
    restedLineRef.current = subject;
    // The balloon keeps off what the field shows of the line.
    const [left, top] = [rect.left + vp.clientLeft, rect.top + vp.clientTop];
    const field = { left: Math.max(0, left), top: Math.max(0, top), right: Math.min(window.innerWidth, left + vp.clientWidth), bottom: Math.min(window.innerHeight, top + vp.clientHeight) };
    const inSight = () => lineInSight(pathPoints(line.path), { x: left + view.x, y: top + view.y, scale: view.scale }, field);
    balloon.rest(subject, { x: event.clientX, y: event.clientY, line: inSight }, (shown) => setToldLine(shown ? line.id : null));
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

  const onMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const button = target.closest('button');
    // `detail` counts the presses of one series.
    if (event.detail <= 1) clicksRef.current = { first: button, onButton: false };
    if (button) clicksRef.current.onButton = true;
    // A `Shift` press would stretch the text selection of the page up to the card, and a stray one would take the focus.
    if ((event.shiftKey && target.closest('.tree-node')) || isStrayPress(event, button)) event.preventDefault();
  };

  /** The press belongs to a double click that began on something else. */
  const isStrayPress = (event: ReactMouseEvent, button: Element | null) => event.detail > 1 && clicksRef.current.first !== button;

  const pressRef = (ref: ExternalRef, cardId: string) => {
    if (!ref.target) return;
    onWalkChange(pressChip(walk, { own: ownLayout, links }, { id: ref.ticketId, taskId: ref.target.taskId, callerId: cardId }));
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
    // A folder under the pointer dims nothing, and no path goes through it.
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
      const edges = new Set<string>(layout.edges.filter((e) => e.kind === 'cycle' && nodes.has(e.from) && nodes.has(e.to)).map((e) => e.id));
      return { active: nodes.size > 0, nodes, edges };
    }
    return { active: false, nodes: new Set<string>(), edges: new Set<string>() };
  }, [branch, focusId, signalFilter, layout, ticketById]);

  // A folder is lit with any of its cards.
  const litFolders = useMemo(
    () => new Set(walk.tickets.filter((called) => highlight.nodes.has(called.id)).map((called) => folderIdOf(called.taskId))),
    [walk.tickets, highlight],
  );

  // In full screen the legend lies over the field; in the page it takes a bar above it.
  const legend = (
    <div className={fullScreen ? 'tree-legend corner' : 'tree-legend'}>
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
  );

  return (
    <div className="tree-shell">
      {!fullScreen && <div className="tree-toolbar">{legend}</div>}

      <div
        ref={viewportRef}
        className={dragging || draggedCard !== null ? 'tree-viewport is-dragging' : 'tree-viewport'}
        onMouseDown={onMouseDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={leaveLine}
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
              const isTold = edge.id === toldLine;
              const isHi = isTold || (highlight.active && highlight.edges.has(edge.id));
              // The line of a folder stands for no link: it keeps its look to a lit card and fades to any other.
              const isDim = highlight.active && !isHi && !(edge.kind === 'folder' && highlight.nodes.has(edge.to));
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
                    className={`edge-path ${edge.kind}${isHi ? ' hi' : ''}${isDim ? ' dimmed' : ''}${inBranch ? ' branch' : ''}${isTold ? ' told' : ''}`}
                    // As thick on the screen at any zoom.
                    style={isTold ? { strokeWidth: TOLD_LINE_WIDTH / view.scale } : undefined}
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
            // Shared by the cards and the folders, those of the task and the called ones.
            const handlers = {
              onMouseEnter: () => setHoveredId(node.id),
              onMouseLeave: () => setHoveredId((cur) => (cur === node.id ? null : cur)),
              onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => onCardPointerDown(event, node.id),
            };
            const folderTask = folderTasks.get(node.id);
            if (folderTask) {
              const folderClasses = ['tree-node', 'node-folder'];
              if (mini) folderClasses.push('mini');
              if (branch?.nodes.has(node.id)) folderClasses.push('in-branch');
              if (node.id === draggedCard?.id) folderClasses.push('dragged');
              if (highlight.active && !litFolders.has(node.id)) folderClasses.push('dimmed');
              return (
                <div
                  key={node.id}
                  className={folderClasses.join(' ')}
                  data-age={ageStep(folderTask.state, folderTask.updatedAt, now)}
                  title={`#${folderTask.id} ${folderTask.title}`}
                  style={{ left: node.x, top: node.y, width: node.width, height: node.height }}
                  {...handlers}
                  onDoubleClick={(event) => {
                    if (event.shiftKey || clicksRef.current.onButton || !onEnterTask) return;
                    enteredRef.current = { top: viewportRef.current!.getBoundingClientRect().top, cardId: walk.tickets.find((ticket) => ticket.taskId === folderTask.id)!.id };
                    onEnterTask(folderTask.id);
                  }}
                >
                  <TaskFolder
                    taskId={folderTask.id}
                    title={folderTask.title}
                    state={folderTask.state}
                    width={node.width}
                    height={node.height}
                    mini={mini}
                    shownCount={walk.tickets.filter((called) => called.taskId === folderTask.id).length}
                    ticketCount={ticketCounts.get(folderTask.id) ?? 0}
                    onClose={() => onWalkChange(closeTask(walk, folderTask.id))}
                  />
                </div>
              );
            }
            const ticket = ticketById.get(node.id);
            if (!ticket) return null;
            const foreign = !ownIds.has(node.id);
            const cardTaskState = foreign ? (tasksById.get(ticket.taskId)?.state ?? 'IN_PROGRESS') : taskState;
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
                  disabled={!ref.target}
                  aria-pressed={ticketById.has(ref.ticketId)}
                  title={ref.target ? undefined : `External ticket ${ref.ticketId}`}
                  aria-label={ref.target && `${label} \u00b7 ${ref.target.role} \u00b7 ${ref.target.name} (${ref.target.state})`}
                  {...(ref.target &&
                    balloon.mark({
                      kind: 'link',
                      from: ref.direction === 'in' ? ref.ticketId : node.id,
                      to: ref.direction === 'in' ? node.id : ref.ticketId,
                      about: ref.ticketId,
                    }))}
                  onClick={(event) => {
                    if (!isStrayPress(event, event.currentTarget)) pressRef(ref, node.id);
                  }}
                >
                  {label}
                </button>
              );
            };
            const classNames = ['tree-node', mini ? 'node-mini' : 'node-card'];
            if (foreign) classNames.push('foreign');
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
                {...handlers}
                onDoubleClick={(event) => {
                  if (!event.shiftKey && !clicksRef.current.onButton) onOpenTicket?.(ticket);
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
                    {showsBlockedMark(cardTaskState, ticket) && (
                      // The empty title keeps the tooltip of the card from coming up over the balloon.
                      <span className="mini-blocked" title="" {...balloon.mark({ kind: 'section', ticketId: ticket.ticketId, section: 'BLOCKED' })}>
                        <svg viewBox="0 0 60 60" aria-hidden="true">
                          <path d="M0 0H41a19 19 0 0 1 19 19V60Z" />
                        </svg>
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <div className="n-top">
                      <StateIcon state={ticket.state} size={15} title={ticket.state} />
                      <span className="n-id">{ticket.ticketId}</span>
                      <ReportBadges ticket={ticket} taskState={cardTaskState} />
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
                            {(expanded ? extRefs : extRefs.slice(0, SHOWN_REFS)).map(refChip)}
                            {hiddenRefs > 0 && (
                              <button
                                type="button"
                                className="chip more"
                                aria-expanded={expanded}
                                aria-label={moreLabel}
                                title={moreLabel}
                                onClick={(event) => {
                                  if (!isStrayPress(event, event.currentTarget)) toggleExpanded(node.id);
                                }}
                              >
                                <span>{expanded ? '\u2212' : '+'}</span>
                              </button>
                            )}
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
            disabled={ownLayout === autoLayout && !hasShift(walk)}
            onClick={() => {
              onDragsChange(NO_DRAGS);
              onWalkChange(placeAnew(walk, { own: autoLayout, links }));
            }}
          >
            Reset Layout
          </button>
        </div>
        {fullScreen && legend}
      </div>
    </div>
  );
}
