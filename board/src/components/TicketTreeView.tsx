import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type SetStateAction } from 'react';
import { flushSync } from 'react-dom';
import { drawAllLinks, type AddedLinks } from '../layout/allLinks';
import { NO_DRAGS, type Drags } from '../layout/regrow';
import { nearestEdge } from '../layout/edgeHit';
import { branchOf, highlightOf, litFoldersOf } from '../layout/highlight';
import { pathPoints, pathText } from '../layout/linePath';
import { applyCardOffsets, branchIds, dragCards, type CardOffsets } from '../layout/cardDrags';
import type { TicketLayoutResult } from '../layout/picture';
import { straightTips } from '../layout/straightTips';
import { hiddenLinks, ticketNumber } from '../layout/ticketLinks';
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
import { type BoardTask, type BoardTicket, type TaskState, type TicketLink } from '../model';
import type { Pointed } from '../taskLinks';
import { useBalloon, type BalloonSubject } from './Balloon';
import { lineInSight } from './balloonPlace';
import { watchDoubleClickHint } from './doubleClickHint';
import type { DocumentTab } from './Markdown';
import { partMark, partSelector } from './pageParts';
import { TaskFolder } from './TaskFolder';
import { TreeTicketCard, type ExternalRef } from './TreeTicketCard';
import {
  computeCardView,
  computeFitView,
  computeInitialView,
  computeZoomScale,
  isMiniScale,
  pickTopRow,
  revealRect,
  scrollToCenter,
  type TreeViewMetrics,
  type ViewportSize,
  type ViewTransform,
} from './treeViewportMath';
import { useTreeTouch } from './useTreeTouch';

export type SignalFilter = null | 'cycles';

/** A press on a card becomes a drag after this many screen pixels. */
const CARD_DRAG_THRESHOLD = 4;

/** How near to a line, in screen pixels, the pointer finds it. */
const LINE_REACH = 8;

/** The same for a finger: together the two sides make the 44 pixels a finger needs. */
const FINGER_LINE_REACH = 22;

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
  ticketsByNumber: ReadonlyMap<string, BoardTicket>;
  now: string;
  onOpenTicket: (ticket: BoardTicket, initialTab?: DocumentTab) => void;
  /** A double click on the folder of another task. */
  onEnterTask: (taskId: number) => void;
  fullScreen: boolean;
  /** Every link has an arrow of its own, also one that repeats a path. */
  showAllLinks: boolean;
  signalFilter: SignalFilter;
  /** The pan and the zoom. */
  view: ViewTransform;
  onViewChange: Dispatch<SetStateAction<ViewTransform>>;
  /** Tells the room of the viewport, and `null` when the tree is no longer drawn. */
  onViewportChange: (size: ViewportSize | null) => void;
  /** The ticket the address of the page has pointed at. */
  pointed: Pointed | undefined;
  onCentred: () => void;
}

/** One list for every card without chips: a new one at each render would redraw the card. */
const NO_REFS: readonly ExternalRef[] = [];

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
  ticketsByNumber,
  now,
  onOpenTicket,
  onEnterTask,
  fullScreen,
  showAllLinks,
  signalFilter,
  view,
  onViewChange: setView,
  onViewportChange,
  pointed,
  onCentred,
}: TicketTreeViewProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  // Cards that show all their cross-task chips; kept while the page is open.
  const [expandedCards, setExpandedCards] = useState<ReadonlySet<string>>(new Set<string>());
  const toggleExpanded = useCallback(
    (cardId: string) =>
      setExpandedCards((cur) => {
        const next = new Set(cur);
        if (!next.delete(cardId)) next.add(cardId);
        return next;
      }),
    [],
  );
  const ownIds = useMemo(() => new Set(tickets.map((t) => t.ticketId)), [tickets]);
  // Every ticket on the canvas: those of the task and those called from other tasks.
  const canvasTickets = useMemo(() => {
    const map = new Map<string, BoardTicket>(tickets.map((t) => [t.ticketId, t]));
    for (const { id } of walk.tickets) {
      const ticket = ticketsByNumber.get(id);
      if (ticket) map.set(id, ticket);
    }
    return map;
  }, [tickets, walk.tickets, ticketsByNumber]);

  // Cross-task mentions displayed as external chips on each ticket card.
  const externalRefsByTicket = useMemo(() => {
    const map = new Map<string, ExternalRef[]>();
    const seen = new Map<string, Set<string>>();
    const taskOf = (id: string) => (canvasTickets.get(id) ?? ticketsByNumber.get(id))?.taskId;
    const addRef = (ownerId: string, otherId: string, direction: 'in' | 'out') => {
      let set = seen.get(ownerId);
      if (!set) {
        set = new Set<string>();
        seen.set(ownerId, set);
      }
      if (set.has(otherId)) return;
      set.add(otherId);
      const list = map.get(ownerId) ?? [];
      list.push({ ticketId: otherId, direction, target: ticketsByNumber.get(otherId) });
      map.set(ownerId, list);
    };
    for (const link of links) {
      if (taskOf(link.from) === taskOf(link.to)) continue;
      if (canvasTickets.has(link.from)) addRef(link.from, link.to, 'out');
      if (canvasTickets.has(link.to)) addRef(link.to, link.from, 'in');
    }
    for (const list of map.values()) {
      list.sort((a, b) => ticketNumber(a.ticketId) - ticketNumber(b.ticketId));
    }
    return map;
  }, [links, canvasTickets, ticketsByNumber]);

  const ownLayout = useMemo(() => applyCardOffsets(autoLayout, drags.offsets), [autoLayout, drags.offsets]);
  const calledLinks = useMemo(() => walkLinks([...ownIds], walk.tickets, links), [ownIds, walk.tickets, links]);
  // The picture only: the search of a place reads the lines as they are routed.
  const drawn = useMemo(() => straightTips(addWalk(ownLayout, walk, calledLinks)), [ownLayout, walk, calledLinks]);
  const [draggedCard, setDraggedCard] = useState<{ id: string; withBranch: boolean } | null>(null);
  const isCardDragged = draggedCard !== null;
  // The arrows added to the last picture: a drag goes on from them.
  const [lastAdded, setLastAdded] = useState<AddedLinks | null>(null);
  const { picture: layout, added } = useMemo(
    () => (showAllLinks ? drawAllLinks(drawn, links, isCardDragged, lastAdded) : { picture: drawn, added: lastAdded }),
    [drawn, links, isCardDragged, showAllLinks, lastAdded],
  );
  // During the render: the same picture drawn from them adds nothing new, so this happens once for a change.
  if (added !== lastAdded) setLastAdded(added);
  // Once for a picture: every move of the field renders the tree, and the texts of 150 arrows take about a millisecond.
  const pathTexts = useMemo(() => layout.edges.map(({ path }) => pathText(path)), [layout]);
  // How many tickets each task has on the whole board, for the folders.
  const ticketCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const { taskId } of ticketsByNumber.values()) counts.set(taskId, (counts.get(taskId) ?? 0) + 1);
    return counts;
  }, [ticketsByNumber]);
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
  // The viewport is there from the first effect to the last.
  useEffect(() => watchDoubleClickHint(viewportRef.current!), []);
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
    [setView, canvasLeft, canvasTop, canvasWidth, canvasHeight],
  );

  // Fit on mount and when entering or leaving full screen. Graph updates keep the current view.
  useLayoutEffect(() => {
    if (fittedFullScreenRef.current === fullScreen) return;
    const initialView = (metrics: TreeViewMetrics) => computeInitialView(metrics, pickTopRow(autoLayout.nodes, layout.nodes, drags.byOwner));
    if (applyViewportFit(fullScreen ? computeFitView : initialView)) {
      fittedFullScreenRef.current = fullScreen;
    }
  }, [fullScreen, applyViewportFit, autoLayout.nodes, layout.nodes, drags.byOwner]);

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
  }, [taskId, setView]);

  const askedId = pointed?.centred === false ? pointed.ticketId : null;
  // In the next frame, for the same reason as above.
  useLayoutEffect(() => {
    if (askedId === null) return;
    const frame = requestAnimationFrame(() => {
      const vp = viewportRef.current;
      const card = layout.nodes.find((n) => n.id === askedId);
      if (!vp || !card) return;
      const { clientWidth: width, clientHeight: height } = document.documentElement;
      if (!fullScreen) window.scrollBy(0, scrollToCenter(vp.getBoundingClientRect().top, height, card.height));
      const rect = vp.getBoundingClientRect();
      const inner = { left: rect.left + vp.clientLeft, top: rect.top + vp.clientTop, width: vp.clientWidth, height: vp.clientHeight - ZOOM_BAR_ROOM };
      flushSync(() => {
        setView(computeCardView(inner, { width, height }, card));
        onCentred();
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [askedId, layout, fullScreen, onCentred, setView]);

  useLayoutEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    // It tells the size also when it starts to observe.
    const observer = new ResizeObserver(() => onViewportChange({ width: vp.clientWidth, height: vp.clientHeight }));
    observer.observe(vp);
    return () => {
      observer.disconnect();
      onViewportChange(null);
    };
  }, [onViewportChange]);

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
  }, [setView]);

  const resetZoom = useCallback(() => {
    const vp = viewportRef.current;
    const width = vp ? (vp.clientWidth || vp.getBoundingClientRect().width) : canvasWidth;
    setView({ x: Math.round((width - canvasWidth) / 2 - canvasLeft), y: Math.round(-canvasTop), scale: 1 });
  }, [setView, canvasLeft, canvasTop, canvasWidth]);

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
    if (event.button !== 0 || (event.target instanceof Element && event.target.closest('button, a, input, label'))) return;
    if (event.pointerType === 'touch') {
      fingers.pressCard(cardId);
      return;
    }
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

  const enterFolder = (folderTaskId: number) => {
    enteredRef.current = { top: viewportRef.current!.getBoundingClientRect().top, cardId: walk.tickets.find((ticket) => ticket.taskId === folderTaskId)!.id };
    onEnterTask(folderTaskId);
  };

  const openNode = (cardId: string) => {
    // The second tap may have opened one, on an arrow beside the card.
    balloon.hide();
    const folder = folderTasks.get(cardId);
    const ticket = canvasTickets.get(cardId);
    if (folder) enterFolder(folder.id);
    else if (ticket) onOpenTicket(ticket);
  };

  /** Lines are thin and lie under the cards, so the nearest one is found by its place, not by an element under the pointer. */
  const findLine = (event: ReactPointerEvent<HTMLDivElement>, under: EventTarget | null, reach: number) => {
    const vp = event.currentTarget;
    const onField = !(under instanceof Element && under.closest(`${partSelector('tree-card')}, ${partSelector('tree-zoom-bar')}`));
    const rect = vp.getBoundingClientRect();
    const point = { x: (event.clientX - rect.left - vp.clientLeft - view.x) / view.scale, y: (event.clientY - rect.top - vp.clientTop - view.y) / view.scale };
    const line = onField ? nearestEdge(linkLines, point, reach / view.scale) : undefined;
    if (!line) return undefined;
    const subject: BalloonSubject = { kind: 'link', from: line.from, to: line.to, hidden: hiddenByLine.get(line.id) };
    // The balloon keeps off what the field shows of the line.
    const [left, top] = [rect.left + vp.clientLeft, rect.top + vp.clientTop];
    const field = { left: Math.max(0, left), top: Math.max(0, top), right: Math.min(window.innerWidth, left + vp.clientWidth), bottom: Math.min(window.innerHeight, top + vp.clientHeight) };
    const inSight = () => lineInSight(pathPoints(line.path), { x: left + view.x, y: top + view.y, scale: view.scale }, field);
    return { line, subject, target: { x: event.clientX, y: event.clientY, line: inSight }, onShown: (shown: boolean) => setToldLine(shown ? line.id : null) };
  };

  const findLineBalloon = (event: ReactPointerEvent<HTMLDivElement>) => {
    // The browser gives a touch beside a card to that card, so here the place itself counts. Beside a button the click goes to the button.
    if (event.target instanceof Element && event.target.closest('button')) return undefined;
    const found = findLine(event, document.elementFromPoint(event.clientX, event.clientY), FINGER_LINE_REACH);
    return found && (() => balloon.tell(found.subject, { ...found.target, byFinger: true }, found.onShown));
  };

  const fingers = useTreeTouch(
    view.scale,
    (next) => {
      balloon.hide();
      setView(next);
    },
    openNode,
    findLineBalloon,
  );

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (fingers.press(event)) return;
    if (event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest(`${partSelector('tree-card')}, button, a, input, label`)) return;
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
    if (event.pointerType === 'touch') {
      fingers.move(event);
      return;
    }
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

  const restOnLine = (event: ReactPointerEvent<HTMLDivElement>) => {
    const found = event.buttons === 0 ? findLine(event, event.target, LINE_REACH) : undefined;
    const rested = restedLineRef.current;
    if (rested && !(rested.kind === 'link' && rested.from === found?.line.from && rested.to === found.line.to)) leaveLine();
    if (!found) return;
    restedLineRef.current = found.subject;
    balloon.rest(found.subject, found.target, found.onShown);
  };

  const endCardDrag = () => {
    cardDragRef.current = null;
    setDraggedCard(null);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    fingers.release(event);
    if (cardDragRef.current?.pointerId === event.pointerId) endCardDrag();
    const origin = dragOriginRef.current;
    if (!origin || origin.pointerId !== event.pointerId) return;
    dragOriginRef.current = null;
    setDragging(false);
  };

  const onPointerCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') fingers.cancel();
    onPointerUp(event);
  };

  const onMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest('button') ?? null;
    // `detail` counts the presses of one series.
    if (event.detail <= 1) clicksRef.current = { first: button, onButton: false };
    if (button) clicksRef.current.onButton = true;
    // A `Shift` press would stretch the text selection of the page up to the card, and a stray one would take the focus.
    if ((event.shiftKey && target?.closest(partSelector('tree-card'))) || isStrayPress(event, button)) event.preventDefault();
  };

  /** The press belongs to a double click that began on something else. */
  const isStrayPress = useCallback((event: ReactMouseEvent, button: Element | null) => event.detail > 1 && clicksRef.current.first !== button, []);

  // The cards get the same functions at every render, so a move of the field draws none of them; what the functions
  // read is taken from the last render.
  const latestRef = useRef({ walk, ownLayout, links, onWalkChange, onOpenTicket, onCardPointerDown });
  useLayoutEffect(() => {
    latestRef.current = { walk, ownLayout, links, onWalkChange, onOpenTicket, onCardPointerDown };
  });
  const enterCard = useCallback((cardId: string) => setHoveredId(cardId), []);
  const leaveCard = useCallback((cardId: string) => setHoveredId((cur) => (cur === cardId ? null : cur)), []);
  const pressCard = useCallback((event: ReactPointerEvent<HTMLDivElement>, cardId: string) => latestRef.current.onCardPointerDown(event, cardId), []);
  const openCard = useCallback((ticket: BoardTicket) => latestRef.current.onOpenTicket(ticket), []);
  const pressRef = useCallback((ref: ExternalRef, cardId: string) => {
    if (!ref.target) return;
    const { walk, ownLayout, links, onWalkChange } = latestRef.current;
    onWalkChange(pressChip(walk, { own: ownLayout, links }, { id: ref.ticketId, taskId: ref.target.taskId, callerId: cardId }));
  }, []);

  // While a card is dragged, the pointer is captured and the highlight stays on that card.
  const focusId = draggedCard?.id ?? hoveredId;
  const branchFocus = draggedCard?.withBranch ?? shiftHeld;
  const branch = useMemo(() => (branchFocus ? branchOf(layout, focusId) : null), [branchFocus, focusId, layout]);
  const highlight = useMemo(
    () => highlightOf(layout, { branch, focusId, cyclesOnly: signalFilter === 'cycles', tickets: canvasTickets }),
    [branch, focusId, signalFilter, layout, canvasTickets],
  );
  const litFolders = useMemo(() => litFoldersOf(walk.tickets, highlight), [walk.tickets, highlight]);

  return (
    <div className="tree-shell">
      <div
        ref={viewportRef}
        className={dragging || draggedCard !== null ? 'tree-viewport is-dragging' : 'tree-viewport'}
        onMouseDown={onMouseDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={leaveLine}
        onTouchEnd={fingers.onTouchEnd}
        onDoubleClickCapture={fingers.onDoubleClickCapture}
        onContextMenu={fingers.onContextMenu}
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

            {layout.edges.map((edge, i) => {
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
                    d={pathTexts[i]}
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
                  {...partMark('tree-card')}
                  title={`#${folderTask.id} ${folderTask.title}`}
                  style={{ left: node.x, top: node.y, width: node.width, height: node.height }}
                  onMouseEnter={() => enterCard(node.id)}
                  onMouseLeave={() => leaveCard(node.id)}
                  onPointerDown={(event) => onCardPointerDown(event, node.id)}
                  onDoubleClick={(event) => {
                    if (event.shiftKey || clicksRef.current.onButton) return;
                    enterFolder(folderTask.id);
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
            const ticket = canvasTickets.get(node.id);
            if (!ticket) return null;
            const foreign = !ownIds.has(node.id);
            return (
              <TreeTicketCard
                key={node.id}
                node={node}
                ticket={ticket}
                taskState={foreign ? (tasksById.get(ticket.taskId)?.state ?? 'IN_PROGRESS') : taskState}
                now={now}
                mini={mini}
                foreign={foreign}
                dimmed={highlight.active && !highlight.nodes.has(node.id)}
                inBranch={branch?.nodes.has(node.id) ?? false}
                dragged={node.id === draggedCard?.id}
                pointed={pointed?.ticketId === node.id}
                expanded={expandedCards.has(node.id)}
                refs={externalRefsByTicket.get(node.id) ?? NO_REFS}
                treeIds={ownIds}
                called={walk.tickets}
                lit={walk.lit}
                clicksRef={clicksRef}
                isStrayPress={isStrayPress}
                onEnter={enterCard}
                onLeave={leaveCard}
                onPointerDown={pressCard}
                onOpen={openCard}
                onPressRef={pressRef}
                onToggleExpanded={toggleExpanded}
              />
            );
          })}
        </div>

        <div className="tree-zoom-bar" {...partMark('tree-zoom-bar')} role="group" aria-label="Zoom controls">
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
      </div>
    </div>
  );
}
