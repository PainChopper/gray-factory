// The living graph on a canvas: the frames, the mouse and the fingers. A frame is asked for only while something moves.
import type { BoardAddress } from '../boardAddress.ts';
import { createTaps, dropRestOfTap } from '../components/treeTouch.ts';
import { carryOver, layoutOf, recall } from './carry.ts';
import { clampK, ease, frameOf, worldAt, zoomAt, type Camera } from './camera.ts';
import { distanceTo, figureOf, nearnessOf, type GraphLook } from './figure.ts';
import { VIEW_TRIP_HEAT, type Field } from './field.ts';
import { seenAt } from './flight.ts';
import { createGraph, SLIDER_KEYS, dragTo, familyOf, foldIn, isHot, light, lightRole, otherEnd, placeNewcomers, sendOff, setOptions, settle, startLayout, tick, warm, type GraphNode, type GraphOptions, type ViewName } from './forces.ts';
import type { Dressing } from './dressing.ts';
import type { GraphData } from './graphData.ts';
import { createGrid } from './grid.ts';
import { changeOptions, flyBack, flyHome, homeOf, keepMoved, keepPlaces } from './home.ts';
import { placeLabels } from './labels.ts';
import type { GraphMemory, Layout } from './memory.ts';
import type { Role, TaskState } from '../model.ts';
import type { PanelValues, TaskRow } from './panels.ts';
import { BY_ROLE, BY_STATE, createPie } from './pie.ts';
import type { Place, Share } from './places.ts';
import { clamp } from './numbers.ts';
import { createPainter, drawGraph, easeLooks, labelSizes } from './paint.ts';
import { figureNow, moveRuns } from './run.ts';
import { tipOf, tipPlace, type Counts, type TipInfo } from './tip.ts';

const TICK = 1000 / 60;
/** A window no wider than this is that of a phone. */
const PHONE = 760;
/** With less motion the forces are worked out when a slider has stood for this long. */
const SLIDER_PAUSE = 300;

export interface GraphViewParts {
  canvas: HTMLCanvasElement;
  /** The element of the tooltip, in the same box as the canvas: the graph only moves it. */
  tip: HTMLElement;
  data: GraphData;
  /** Where the circles were left: read when a mode is shown, written when it is left. */
  memory: GraphMemory;
  /** What the panels are set to when the graph is made; later changes come by `setValues`. */
  values: PanelValues;
  /** What the tasks are drawn as when the graph is made; later changes come by `setLook`. */
  look: GraphLook;
  /** The graph has failed and stopped: it is to be taken away. */
  onError: (error: unknown) => void;
  /** The circle the tooltip is about, or nothing. */
  onTip: (info: TipInfo | null) => void;
  onCounts: (counts: Counts) => void;
  /** All tasks of the board as they are shown now, for the table; told along with the counts. */
  onRows: (rows: TaskRow[]) => void;
  /** The task whose circles are lit; `reveal`: it was pointed at in the graph, and its row is to be brought into sight. */
  onFocus: (taskId: number | null, reveal: boolean) => void;
  /** A double click or a double tap on a circle. */
  onOpen: (address: BoardAddress) => void;
  /** A click or a tap on the empty field: the chosen role is let go. */
  onEmptyPress: () => void;
  /** Whether there is something in the tiles that `reset` would put back. */
  onArranged: (isArranged: boolean) => void;
}

export interface GraphView {
  /** Takes what the board holds now. The circles stay where they are; new ones come in beside their neighbours. */
  update: (data: GraphData) => void;
  setMode: (mode: GraphOptions['mode']) => void;
  setValues: (values: PanelValues) => void;
  /** Draws the tasks as circles or as snowmen. Moves nothing in the graph. */
  setLook: (look: GraphLook) => void;
  /** Draws something over the picture, or nothing more. Moves nothing in the graph. */
  setDressing: (dressing: Dressing | null) => void;
  /** Lights a task as the pointer on its circle does, but with no tooltip; nothing takes away only that light. */
  point: (taskId: number | null) => void;
  /** Takes away the light and the tooltip, whoever has put them there. */
  unlight: () => void;
  /** Lights the tasks and tickets of a role; a circle under the pointer comes first. */
  setRole: (role: Role | null) => void;
  /** Brings a task to the middle of the top `height` pixels of the canvas. */
  lookAt: (taskId: number, height: number) => void;
  /** Shows everything and keeps it in view. */
  fit: () => void;
  /** Puts back the tiles and the tasks in them that the reader has moved. */
  reset: () => void;
  /** To be called when the tooltip has got another content: its size has changed. */
  placeTip: () => void;
  destroy: () => void;
}

/**
 * What one pressed pointer moves: a circle, held by the place where it was taken (`from`: its place in its region), a
 * tile, or the whole picture.
 */
type Grab =
  | { node: GraphNode; dx: number; dy: number; from: Share; moved: boolean }
  | { node: null; tile: TaskState; moved: boolean }
  | { node: null; tile: null; x: number; y: number; moved: boolean };

const addressOfNode = (n: GraphNode): BoardAddress => (n.kind === 'task' ? { kind: 'task', taskId: n.id } : { kind: 'ticket', ticketId: n.id, tab: null });

export function createGraphView({ canvas, tip, data: first, memory, values, look: firstLook, onError, onTip, onCounts, onRows, onFocus, onOpen, onEmptyPress, onArranged }: GraphViewParts): GraphView {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2d context for the graph');
  let data = first, dataText = JSON.stringify(first);
  let graph = createGraph(data, values);
  let look = firstLook;
  const grid = createGrid(memory.tiles);
  /** The regions of each view; the columns and the tiles are the same ones. */
  const fields: Record<ViewName, Field | null> = { graph: null, kanban: grid, tiles: grid, states: createPie(BY_STATE), roles: createPie(BY_ROLE) };
  const allFields = [...new Set(Object.values(fields))].filter((field) => field !== null);
  const painter = createPainter(context, 1, () => document.createElement('canvas'));
  const cam: Camera = { x: 0, y: 0, k: 1 };
  const size = { w: 0, h: 0 };
  const lessMotion = window.matchMedia('(prefers-reduced-motion:reduce)');
  const listening = new AbortController();
  const { signal } = listening;

  let started = false, frameAsked = 0, last = 0, spare = 0, labelsDue = 0;
  /** The camera keeps everything in view until the reader moves it. */
  let follow = true;
  let glide: Camera | null = null;
  /** A wheel zoom on its way. */
  let zoom: { k: number; sx: number; sy: number } | null = null;
  let tipNode: GraphNode | null = null;
  /** The circle that `point` has lit, until the mouse or a finger on the canvas takes the light over. */
  let pointed: GraphNode | null = null;
  /** The values of the panels that wait for a slider to stop, with their timer. */
  let waiting: { values: PanelValues; timer: number } | null = null;

  /** A failure in a frame or a handler would leave a graph that stands still without a word: it stops and tells. */
  const guard = <A extends unknown[]>(run: (...args: A) => void) => (...args: A) => {
    try {
      run(...args);
    } catch (error) {
      stop();
      onError(error);
    }
  };

  function stop() {
    listening.abort();
    window.clearTimeout(waiting?.timer);
    observer.disconnect();
    window.cancelAnimationFrame(frameAsked);
    frameAsked = 0;
  }

  const narrow = () => size.w <= PHONE;
  const view = () => ({ x: 0, y: 0, w: size.w, h: size.h });
  /** How far the picture is between the last two ticks. */
  const partNow = () => (isHot(graph) ? spare / TICK : 1);
  /** Where a node is seen in the window now. */
  const inWindow = (n: GraphNode): Place => {
    const { x, y } = seenAt(n, partNow());
    return { x: x * cam.k + cam.x, y: y * cam.k + cam.y };
  };
  /** The camera that shows everything that is drawn. */
  function framed() {
    if (graph.field) return graph.field.frame(size);
    // On the way back it shows where the circles are going.
    const list = graph.home ? graph.liveNodes.map((n) => ({ ...homeOf(graph, n), kind: n.kind, rTo: n.rTo })) : graph.liveNodes;
    return frameOf(list, view(), narrow(), (n) => figureOf(n.kind, n.rTo, look));
  }

  function wake() {
    if (frameAsked || !started || signal.aborted) return;
    last = 0;
    frameAsked = window.requestAnimationFrame(guarded);
  }

  function showCounts() {
    const visible = graph.tasks.filter((t) => t.on).length;
    onCounts({
      mode: graph.options.mode,
      tasks: graph.tasks.length,
      visible,
      links: graph.edges.filter((e) => e.on && e.kind !== 'member' && e.kind !== 'ticket').length,
      tickets: graph.liveNodes.length - visible,
    });
    onRows(graph.tasks.map((t) => ({ id: t.id, title: t.title, state: t.state, links: t.degree, on: t.on, tickets: t.tickets.map(({ id, title }) => ({ id, title })) })));
  }

  const tellFocus = (reveal: boolean) => onFocus(graph.focus && familyOf(graph.focus).id, reveal);

  function placeTip() {
    const n = tipNode;
    if (!n || n !== graph.focus) return;
    // It stands on the side with fewer of the neighbours.
    const aside = n.edges.filter((e) => e.on && e.hiTo).reduce((s, e) => s + Math.sign(otherEnd(e, n).x - n.x), 0) > 0;
    const { x, y } = inWindow(n);
    const { left, top } = tipPlace({
      // The top is the farthest a figure reaches from its node.
      x, y, r: figureOf(n.kind, n.rTo * cam.k, look, nearnessOf(y, size.h)).top,
      tip: { w: tip.offsetWidth, h: tip.offsetHeight }, stage: size, narrow: narrow(), aside,
    });
    tip.style.transform = `translate(${left}px,${top}px)`;
  }

  function showTip(n: GraphNode | null) {
    tipNode = n;
    onTip(n && tipOf(n));
  }

  function setFocus(n: GraphNode | null, reveal = true) {
    pointed = null;
    if (n === graph.focus) return;
    light(graph, n);
    tellFocus(reveal);
    labelsDue = 0;
    wake();
  }

  /** Changes the options in the view there is, or goes to another one. */
  function change(next: Partial<GraphOptions>) {
    const was = graph.options, { view } = { ...was, ...next };
    if (view !== was.view) {
      letGo(); press = null; showTip(null);
      follow = true; zoom = null;
      grid.hot = null;
      fields[view]?.resize(size, narrow());
    }
    changeOptions(graph, next, { memory, field: fields[view], data, size });
    tellArranged();
  }
  const tellArranged = () => onArranged(graph.options.view === 'tiles' && grid.isArranged());

  /** Every task gets a new place in its region: the regions have another shape now. */
  function dealAgain(heat: number) {
    for (const t of graph.tasks) t.goal = null;
    graph.field?.arrange(graph);
    sendOff(graph, VIEW_TRIP_HEAT);
    if (graph.liveNodes.length) warm(graph, heat);
    tellArranged();
  }

  function applyValues(next: PanelValues) {
    const before = graph.options;
    if (started) change(next);
    else setOptions(graph, next);
    if (!started || JSON.stringify(graph.options) === JSON.stringify(before)) return;
    // The circle under the pointer may have gone, or have other links now.
    showTip(tipNode && graph.focus);
    tellFocus(false);
    showCounts();
    labelsDue = 0;
    wake();
  }

  function setValues(next: PanelValues) {
    window.clearTimeout(waiting?.timer);
    waiting = null;
    const { query, color, view } = graph.options;
    if (!lessMotion.matches || SLIDER_KEYS.every((key) => next[key] === graph.options[key])) {
      applyValues(next);
      return;
    }
    // The search and the colouring do not move anything, so they need not wait, and neither does another view.
    if (next.query !== query || next.color !== color || next.view !== view) applyValues({ ...graph.options, query: next.query, color: next.color, view: next.view });
    const timer = window.setTimeout(guard(() => {
      waiting = null;
      applyValues(next);
    }), SLIDER_PAUSE);
    waiting = { values: next, timer };
  }

  /** Keeps the camera where the reader can see the task: the panels of a small window lie over the lower part. */
  function lookAt(taskId: number, height: number) {
    const t = graph.tasks.find((task) => task.id === taskId);
    if (!started || !t?.on) return;
    // The regions are all in sight already, but for what the panels cover.
    if (graph.field && follow && t.y * cam.k + cam.y < height) return;
    follow = false; zoom = null;
    const k = Math.max(cam.k, 1);
    glide = { k, x: size.w / 2 - t.x * k, y: height / 2 - t.y * k };
    wake();
  }

  /** Moves the camera, after the zoom of the wheel or after all there is to see; true while it is on the way. */
  function moveCamera(pace: (ms: number) => number): boolean {
    if (zoom) {
      const k = Math.abs(Math.log(zoom.k / cam.k)) < .002 ? zoom.k : cam.k * (zoom.k / cam.k) ** pace(55);
      zoomAt(cam, k, zoom.sx, zoom.sy);
      if (k === zoom.k) zoom = null;
      return true;
    }
    if (follow) glide = framed();
    if (!glide) return false;
    const share = pace(190);
    const far = [ease(cam, 'x', glide.x, share, .2), ease(cam, 'y', glide.y, share, .2), ease(cam, 'k', glide.k, share, .0005)].some(Boolean);
    if (!far) glide = null;
    return far;
  }

  function frame(now: number) {
    frameAsked = 0;
    const dt = last ? Math.min(60, now - last) : TICK;
    last = now;
    // With less motion everything is at its goal at once; only what is dragged moves with the pointer.
    const pace = (ms: number) => (lessMotion.matches ? 1 : 1 - Math.exp(-dt / ms));
    let moving = false;
    for (const field of allFields) if (field.alpha > 0) moving = field.move(graph, pace(190)) || moving;
    const wasHot = isHot(graph);
    if (lessMotion.matches && graph.heatTo === 0) while (isHot(graph)) step();
    if (isHot(graph)) {
      spare += dt;
      for (let i = 0; spare >= TICK - .01 && i < 4 && isHot(graph); i++) { spare -= TICK; step(); }
      spare = clamp(spare, 0, TICK);
    }
    if (wasHot && !isHot(graph)) keepPlaces(graph, memory);
    if (isHot(graph)) moving = true;
    else for (const n of graph.liveNodes) { n.px = n.x; n.py = n.y; }

    const part = partNow();
    let busy = easeLooks(graph, pace(160), pace(70));
    for (const field of allFields) busy = ease(field, 'alpha', field === graph.field ? 1 : 0, pace(160)) || busy;
    busy = ease(grid, 'layersAlpha', graph.options.view === 'tiles' ? 1 : 0, pace(160)) || busy;
    moving = moveCamera(pace) || moving;
    if (moving) placeTip();
    busy = moveRuns(graph, part, dt, look !== null && !lessMotion.matches) || busy;
    drawGraph(painter, graph, { cam, width: size.w, height: size.h, part, still: !moving, look, fields: allFields });
    // Names look for a free place ten times a second, and once more when everything stands.
    if (now >= labelsDue) {
      placeLabels(graph, { cam, width: size.w, height: size.h, view: view(), look }, labelSizes(painter));
      labelsDue = moving ? now + 100 : Infinity;
      busy = true;
    } else if (!moving && labelsDue !== Infinity) { labelsDue = 0; busy = true; }
    if (moving || busy) frameAsked = window.requestAnimationFrame(guarded);
  }
  const guarded = guard(frame);

  const step = () => (graph.home ? flyHome(graph) : tick(graph, size));

  /**
   * A graph just opened stands where it was left. One seen for the first time is worked out in advance, folded to the
   * centre and let go.
   */
  function start() {
    started = true;
    const left = memory.layouts.get(graph.options.mode), field = fields[graph.options.view];
    if (field) openField(field, left);
    else if (left && recall(graph, left)) Object.assign(cam, framed());
    else layOut();
    showCounts();
  }

  /** Opens with the regions and the circles at rest in them, dealt out by where they stand in `graph`. */
  function openField(field: Field, left: Layout | undefined) {
    if (left) recall(graph, left);
    graph.field = field;
    field.resize(size, narrow());
    field.arrange(graph);
    for (const n of graph.nodes) n.placed = false;
    placeNewcomers(graph);
    graph.heat = .5;
    settle(graph, size);
    Object.assign(cam, framed());
    tellArranged();
  }

  function layOut() {
    startLayout(graph, size);
    keepPlaces(graph, memory);
    Object.assign(cam, framed());
    // With less motion too: the first frame settles the forces unseen, so that a later warming moves the circles as little.
    if (graph.liveNodes.length) foldIn(graph);
  }

  /**
   * Keeps where the circles stand, or, while they are on the way, where they would come to rest. In the other views and on
   * the way back from them the places of `graph` are kept already.
   */
  function remember() {
    if (!started || !graph.liveNodes.length || graph.field || graph.home) return;
    let kept = graph;
    if (isHot(graph)) {
      kept = carryOver(graph, data).graph;
      kept.heatTo = 0;
      for (const n of kept.nodes) n.held = false;
      settle(kept, size);
    }
    memory.layouts.set(graph.options.mode, layoutOf(kept));
  }

  function update(next: GraphData) {
    const text = JSON.stringify(next);
    if (text === dataText) return;
    data = next; dataText = text;
    if (started) keepPlaces(graph, memory);
    const returns = graph.home !== null;
    const { graph: carried, find, isNew } = carryOver(graph, next);
    graph = carried;
    const node = (n: GraphNode | null) => n && find(n);
    if (grab?.node) {
      const held = find(grab.node);
      // The dragged circle has left the board: the gesture ends, and the finger that is still down does nothing.
      if (held?.on) grab.node = held;
      else {
        if (held) held.held = false;
        grab = null; press = null; graph.heatTo = 0;
        canvas.classList.remove('moving');
      }
    }
    if (press?.node) {
      press.node = node(press.node);
      if (!press.node) press = null;
    }
    tapped = node(tapped);
    pointed = node(pointed);
    if (tipNode) {
      const told = find(tipNode);
      showTip(told?.on ? told : null);
    }
    tellFocus(false);
    if (!started) return;
    // Nothing to lay out in a graph without links: it would only ask for empty frames.
    if (returns) flyBack(graph, memory, data, size);
    else if (isNew && !graph.field && graph.liveNodes.length) layOut();
    showCounts();
    tellArranged();
    labelsDue = 0;
    wake();
  }

  /** Takes the size of the canvas and the density of the screen. A window that is not shown yet measures nothing. */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(3, window.devicePixelRatio || 1);
    if (!w || !h || (w === size.w && h === size.h && dpr === painter.dpr)) return;
    size.w = w; size.h = h; painter.dpr = dpr;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    if (started && graph.field) { graph.field.resize(size, narrow()); dealAgain(.3); }
    if (!started) start();
    // A new size empties the canvas, and the browser paints it before the next frame.
    else drawGraph(painter, graph, { cam, width: w, height: h, part: partNow(), still: !frameAsked, look, fields: allFields });
    labelsDue = 0;
    wake();
  }
  const observer = new ResizeObserver(guard(resize));
  observer.observe(canvas);
  // The observer is silent when only the density changes: a window moved to another screen.
  let density: MediaQueryList | null = null;
  function watchDensity() {
    density?.removeEventListener('change', onDensity);
    density = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    density.addEventListener('change', onDensity, { signal });
  }
  function onDensity() {
    guard(resize)();
    watchDensity();
  }
  watchDensity();

  /* Mouse and fingers */
  const pointers = new Map<number, Place>(); // the pressed ones
  let grab: Grab | null = null;
  /** While two are pressed: the distance and the scale at the start, and the point of the graph between them. */
  let pinch: { d: number; k: number; wx: number; wy: number } | null = null;
  let press: { x: number; y: number; time: number; node: GraphNode | null } | null = null;
  const taps = createTaps();
  let byFinger = false;
  /** Opened by the `touchend` of the second tap. */
  let tapped: GraphNode | null = null;

  const at = (event: MouseEvent): Place => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  /**
   * The node seen under the pointer, or the nearest one within reach. Among snowmen the one drawn on top wins where figures
   * overlap: a dot of a ticket, then a bright figure, then the lower snowman. A dot that lies on a snowman is caught with
   * the same miss as beside it, unless it is dim and the snowman is not, or the pointer is nearer to the node of the task.
   */
  function nodeAt({ x, y }: Place, touch: boolean): GraphNode | null {
    const reach = touch ? 14 : 5;
    let best: GraphNode | null = null, least = reach;
    /** The dot of a ticket that the pointer has just missed. */
    let dot: GraphNode | null = null, missed = reach;
    for (const n of graph.liveNodes) {
      const { x: nx, y: ny } = inWindow(n);
      let d = distanceTo(figureNow(n, figureOf(n.kind, n.rTo * cam.k, look, nearnessOf(ny, size.h))), x - nx, y - ny);
      if (look && n.kind === 'ticket' && d > 0 && d < missed) { missed = d; dot = n; }
      // The order of `drawNodes`: the dim before the bright, the snowmen before the dots.
      if (look && d <= 0) d = -1e9 * ((n.kind === 'ticket' ? 4 : 1) + (n.lit > .5 ? 2 : 0)) - ny;
      if (d < least) { least = d; best = n; }
    }
    const onSnowman = best?.kind === 'task' && least <= 0;
    const far = (n: GraphNode) => { const p = inWindow(n); return Math.hypot(p.x - x, p.y - y); };
    return dot && onSnowman && (dot.lit > .5 || best!.lit <= .5) && far(dot) <= far(best!) ? dot : best;
  }

  function tileAt({ x, y }: Place) {
    const [wx, wy] = worldAt(cam, x, y);
    return graph.options.view === 'tiles' ? grid.tileAt({ x: wx, y: wy }) : null;
  }

  /** Begins a pinch with the first two of the pressed pointers, at the scale the camera has now. */
  function startPinch() {
    const [a, b] = [...pointers.values()], [wx, wy] = worldAt(cam, (a.x + b.x) / 2, (a.y + b.y) / 2);
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: cam.k, wx, wy };
  }

  const soon = () => { labelsDue = Math.min(labelsDue, last + 100); };

  function letGo() {
    const was = grab;
    grab = null;
    canvas.classList.remove('moving');
    if (!was?.moved) return;
    graph.heatTo = 0;
    if (was.node) {
      const n = was.node;
      n.held = false;
      if (!graph.field) keepMoved(graph, memory, n);
      else if (n.kind === 'task') { graph.field.putDown(graph, n, was.from); warm(graph, .3); }
    } else if (was.tile) {
      grid.lift = null; graph.lifted = null;
      light(graph, graph.focus);
      warm(graph, .3);
    }
    tellArranged();
    wake();
  }

  function open(n: GraphNode) {
    // The browser may still send the `click` and the `dblclick` of this press to what has come under it.
    dropRestOfTap(window);
    onOpen(addressOfNode(n));
  }

  canvas.addEventListener('pointerdown', guard((event: PointerEvent) => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    const place = at(event);
    pointers.set(event.pointerId, place);
    byFinger = event.pointerType === 'touch';
    tapped = null;
    zoom = null;
    if (pointers.size === 2) {
      letGo(); press = null; showTip(null); follow = false; glide = null;
      startPinch();
      return;
    }
    if (pointers.size > 2) return;
    const node = nodeAt(place, byFinger);
    press = { ...place, time: event.timeStamp, node };
    const tile = node ? null : tileAt(place);
    if (node) {
      const [x, y] = worldAt(cam, place.x, place.y);
      grab = { node, dx: node.x - x, dy: node.y - y, from: graph.field?.shareAt(familyOf(node)) ?? { u: 0, v: 0 }, moved: false };
    } else if (tile) grab = { node, tile, moved: false };
    else grab = { node, tile, x: place.x - cam.x, y: place.y - cam.y, moved: false };
  }), { signal });

  canvas.addEventListener('pointermove', guard((event: PointerEvent) => {
    const place = at(event);
    if (!pointers.has(event.pointerId)) {
      if (event.pointerType === 'touch') return;
      const n = nodeAt(place, false), tile = n ? null : tileAt(place);
      canvas.classList.toggle('over', n !== null);
      canvas.classList.toggle('tile', tile !== null);
      if (tile !== grid.hot) { grid.hot = tile; wake(); }
      pointed = null;
      if (n !== graph.focus || n !== tipNode) { setFocus(n); showTip(n); }
      return;
    }
    pointers.set(event.pointerId, place);
    if (pinch) {
      if (pointers.size < 2) return;
      const [a, b] = [...pointers.values()];
      cam.k = clampK(pinch.k * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d);
      cam.x = (a.x + b.x) / 2 - pinch.wx * cam.k; cam.y = (a.y + b.y) / 2 - pinch.wy * cam.k;
      soon();
      wake();
      return;
    }
    if (!grab || !press) return;
    if (!grab.moved) {
      if (Math.hypot(place.x - press.x, place.y - press.y) < (event.pointerType === 'touch' ? 8 : 4)) return;
      grab.moved = true;
      canvas.classList.add('moving');
      showTip(null);
      if (grab.node) {
        grab.node.held = true;
        if (grab.node.kind === 'task') grab.node.trip = 0;
        graph.heatTo = .3;
        setFocus(grab.node);
      } else if (grab.tile) {
        const [x, y] = worldAt(cam, press.x, press.y);
        grid.takeTile(grab.tile, { x, y });
        graph.lifted = grab.tile;
        setFocus(null); light(graph, null);
      }
      // The regions stay in the picture whatever is moved in them.
      if (!graph.field || !(grab.node || grab.tile)) { follow = false; glide = null; }
    }
    const [x, y] = worldAt(cam, place.x, place.y);
    if (grab.node) dragTo(grab.node, x + grab.dx, y + grab.dy);
    else if (grab.tile) {
      if (grid.dragTile(graph, { x, y })) { grid.arrange(graph); warm(graph, .3); }
    } else { cam.x = place.x - grab.x; cam.y = place.y - grab.y; }
    soon();
    wake();
  }), { signal });

  function release(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return;
    const pressed = press, moved = grab?.moved === true;
    letGo();
    press = null;
    if (pinch) {
      if (!pointers.size) pinch = null;
      // One of the two may be gone and a third have taken its place: the picture stays as it is under the new pair.
      else if (pointers.size > 1) startPinch();
      taps.forget(event.timeStamp);
      return;
    }
    if (event.type !== 'pointerup' || !pressed || moved) {
      taps.forget(event.timeStamp);
      if (event.pointerType !== 'touch') showTip(graph.focus);
      return;
    }
    const { node, time } = pressed;
    const opens = taps.tap({ cardId: node && String(node.id), time, lifted: event.timeStamp });
    if (opens !== null && node) {
      // A finger opens at `touchend`: only there the click that would follow can be kept back.
      if (event.pointerType === 'touch') tapped = node;
      else open(node);
      return;
    }
    setFocus(node); showTip(node);
    if (!node) onEmptyPress();
  }
  const released = guard(release);
  canvas.addEventListener('pointerup', released, { signal });
  canvas.addEventListener('pointercancel', released, { signal });
  canvas.addEventListener('lostpointercapture', released, { signal }); // the browser may take the pointer away without a pointerup

  canvas.addEventListener('touchend', guard((event: TouchEvent) => {
    const n = tapped;
    tapped = null;
    if (!n) return;
    if (event.cancelable) event.preventDefault();
    open(n);
  }), { signal });
  // Safari on an iPhone gives the page only the first of two taps, and then a `dblclick`: see `createTaps`.
  canvas.addEventListener('dblclick', guard((event: MouseEvent) => {
    if (!byFinger) return;
    const id = taps.doubleClick(), n = nodeAt(at(event), true);
    if (n && id === String(n.id)) open(n);
  }), { signal });

  canvas.addEventListener('pointerleave', guard((event: PointerEvent) => {
    if (pointers.size || event.pointerType === 'touch') return;
    grid.hot = null;
    // The table lights its row before the canvas hears that the pointer has gone there: that light stays.
    if (!pointed) setFocus(null);
    showTip(null); wake();
  }), { signal });

  canvas.addEventListener('wheel', guard((event: WheelEvent) => {
    event.preventDefault();
    follow = false; glide = null;
    const step = event.deltaY * (event.deltaMode === 1 ? 33 : 1) * (event.ctrlKey ? .01 : .0016);
    const { x, y } = at(event);
    zoom = { k: clampK((zoom?.k ?? cam.k) * Math.exp(-step)), sx: x, sy: y };
    soon();
    wake();
  }), { passive: false, signal });

  return {
    update: guard(update),
    setMode: guard((mode: GraphOptions['mode']) => {
      if (!started || mode === graph.options.mode) return;
      showTip(null);
      if (graph.field || graph.home) change({ mode });
      else {
        remember();
        setOptions(graph, { mode });
        const left = memory.layouts.get(mode);
        if (left) recall(graph, left);
      }
      tellFocus(false);
      showCounts();
      labelsDue = 0;
      wake();
    }),
    setValues: guard(setValues),
    setLook: guard((next: GraphLook) => {
      if (next === look) return;
      look = next;
      // A snowman and a circle have different places for their names: the names come in anew.
      for (const n of graph.nodes) { n.labelA = n.labelTo = n.side = 0; n.next = null; }
      placeTip();
      labelsDue = 0;
      wake();
    }),
    setDressing: guard((next: Dressing | null) => {
      if (next === painter.dressing) return;
      painter.dressing = next;
      wake();
    }),
    point: guard((taskId: number | null) => {
      if (taskId === null && (!pointed || pointed !== graph.focus)) return;
      const t = graph.tasks.find((task) => task.id === taskId && task.on) ?? null;
      showTip(null);
      setFocus(t, false);
      pointed = t;
    }),
    unlight: guard(() => {
      showTip(null);
      setFocus(null, false);
    }),
    setRole: guard((role: Role | null) => {
      if (role === graph.role) return;
      lightRole(graph, role);
      labelsDue = 0;
      wake();
    }),
    lookAt: guard(lookAt),
    fit: guard(() => {
      follow = true; zoom = null;
      labelsDue = 0;
      wake();
    }),
    reset: guard(() => {
      if (!started || graph.options.view !== 'tiles') return;
      letGo(); press = null;
      grid.reset();
      dealAgain(.5);
      labelsDue = 0;
      wake();
    }),
    placeTip: guard(placeTip),
    destroy() {
      // A graph that has failed has stopped already, and its places are not worth keeping.
      if (signal.aborted) return;
      // The places are kept with the settings the reader has left: a slider that has just moved counts.
      if (waiting) guard(applyValues)(waiting.values);
      if (signal.aborted) return;
      stop();
      guard(remember)();
    },
  };
}
