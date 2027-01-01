// The picture of the graph on a canvas that is given from outside.
import { ease, type Camera } from './camera.ts';
import { figureOf, nearnessOf, reachOf, type GraphLook } from './figure.ts';
import type { Field } from './field.ts';
import { seenAt } from './flight.ts';
import type { Graph, GraphEdge, GraphNode, TaskNode, TicketNode, Tint } from './forces.ts';
import { labelBoxIn, labelPicture, type SizeOfLabel } from './labels.ts';
import { mix } from './mix.ts';
import { clamp, smooth } from './numbers.ts';
import { BLEND_COLORS, blendOf, NO_TICKETS, ringArcs, ROLE_COLORS, roleShares } from './roles.ts';
import { figureNow, pointNow } from './run.ts';
import { paintShadow, paintSnowman, SHADOW_REACH } from './snowman.ts';
import { drawIcon, glowOf, type Painter } from './sprites.ts';
import { BG, STATE_LOOKS } from './stateShapes.ts';

export const createPainter = (g: CanvasRenderingContext2D, dpr: number, createCanvas: () => HTMLCanvasElement): Painter =>
  ({ g, dpr, createCanvas, color: 'state', field: null, sprites: new Map(), labels: new WeakMap(), dressing: null });

/** The sizes of the names, for `placeLabels`. */
export const labelSizes = (painter: Painter): SizeOfLabel => (n, short) => labelPicture(painter, n, short);

const EDGE_LOOKS: Record<GraphEdge['kind'], { color: string; alpha: number }> = {
  via: { color: '#6d868f', alpha: .5 }, member: { color: '#7d929a', alpha: .3 }, ticket: { color: '#6d868f', alpha: .3 },
  related: { color: '#8da2d6', alpha: .9 }, blocks: { color: '#ffb454', alpha: .95 },
};

interface LineGroup { color: string; alpha: number; w: number; lines: number[] }

/** Lines of one look are drawn as one path. `quiet`: how much of the regions is seen; over them the links are dimmed. */
function drawEdges(painter: Painter, graph: Graph, k: number, width: number, height: number, look: GraphLook, quiet: number) {
  const { g } = painter;
  const groups = new Map<string, LineGroup>(), heads: { x: number; y: number; ux: number; uy: number; size: number; color: string; alpha: number }[] = [];
  const thick = clamp(Math.sqrt(k), .75, 1.7);
  for (const e of graph.edges) {
    if (e.vis < .01) continue;
    const { a, b } = e, style = EDGE_LOOKS[e.kind];
    if (Math.max(a.sx, b.sx) < 0 || Math.min(a.sx, b.sx) > width || Math.max(a.sy, b.sy) < 0 || Math.min(a.sy, b.sy) > height) continue;
    let { alpha } = style, line = .7;
    if (e.kind === 'via') { line = .7 + .55 * Math.log2(e.weight); alpha = Math.min(.8, .34 + .07 * Math.log2(e.weight)); }
    else if (e.kind === 'related') line = 2.2;
    else if (e.kind === 'blocks') line = 2.4;
    else if (e.kind === 'ticket') { line = .8; if (e.pair) alpha = .17; }
    if (e.kind !== 'member') alpha *= 1 - .68 * quiet * (1 - e.hi);
    alpha = (alpha + ((e.kind === 'ticket' || e.kind === 'member' ? .5 : 1) - alpha) * e.hi * .85) * // hundreds of ticket links must not merge into a blot
      e.vis * (.1 + .9 * e.lit);
    const step = Math.round(alpha * 32), hi = Math.round(e.hi * 4), direct = e.kind === 'related' || e.kind === 'blocks';
    if (!step) continue;
    const color = direct ? style.color : mix('#4fc9c0', style.color, hi / 4);
    const w = Math.round((line + hi / 4 * .7) * thick * 5) / 5;
    const key = `${direct ? 1 : 0}${hi}|${color}|${step}|${w}`;
    let group = groups.get(key);
    if (!group) groups.set(key, group = { color, alpha: step / 32, w, lines: [] });
    let bx = b.sx, by = b.sy;
    if (e.kind === 'blocks') {
      const dx = bx - a.sx, dy = by - a.sy, d = Math.hypot(dx, dy) || 1, size = 6 + 4 * thick;
      const cut = reachOf(figureNow(b, figureOf(b.kind, b.r * k, look, nearnessOf(b.sy, height))), -dx / d, -dy / d) + 2;
      if (d > cut + size) {
        const tx = bx - dx / d * cut, ty = by - dy / d * cut;
        bx = tx - dx / d * size * .8; by = ty - dy / d * size * .8;
        heads.push({ x: tx, y: ty, ux: dx / d, uy: dy / d, size, color, alpha: step / 32 });
      }
    }
    group.lines.push(a.sx, a.sy, bx, by);
  }
  for (const [, s] of [...groups].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    g.globalAlpha = s.alpha; g.strokeStyle = s.color; g.lineWidth = s.w;
    g.beginPath();
    for (let i = 0; i < s.lines.length; i += 4) { g.moveTo(s.lines[i], s.lines[i + 1]); g.lineTo(s.lines[i + 2], s.lines[i + 3]); }
    g.stroke();
  }
  for (const { x, y, ux, uy, size, color, alpha } of heads) {
    g.globalAlpha = alpha; g.fillStyle = color;
    g.beginPath(); g.moveTo(x, y);
    g.lineTo(x - ux * size - uy * size * .5, y - uy * size + ux * size * .5);
    g.lineTo(x - ux * size + uy * size * .5, y - uy * size - ux * size * .5);
    g.fill();
  }
}

// Up to 7 radians: a little more than the full turn.
const dot = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, 7); };

/** A ticket is a dot in the colour of its role, with a ring of its state unless it is done. */
function paintTicket(painter: Painter, n: TicketNode, x: number, y: number, r: number, shade: number, focused: boolean, tint: Tint) {
  const { g } = painter;
  g.globalAlpha = shade * (n.state === 'CANCELLED' ? .45 : 1);
  g.fillStyle = mix(BLEND_COLORS[n.role], ROLE_COLORS[n.role], tint.blend);
  dot(g, x, y, r); g.fill();
  if (n.state !== 'DONE' || focused) {
    g.strokeStyle = focused ? '#ffffff' : STATE_LOOKS[n.state].color; g.lineWidth = Math.max(1.2, r * .4);
    dot(g, x, y, r + g.lineWidth); g.stroke();
  }
}

const INSIDE = '#1f262b';

/** A ring of arcs clockwise from the top: each role takes the share of the tickets of the task. No tickets: a grey ring. */
function drawShares(g: CanvasRenderingContext2D, n: TaskNode, x: number, y: number, r: number) {
  const width = Math.min(Math.max(2.6, r * .27), r * .75), middle = r - width / 2;
  const arcs = ringArcs(roleShares(n.tickets));
  g.lineWidth = width;
  if (!arcs.length) { g.strokeStyle = NO_TICKETS.role; dot(g, x, y, middle); g.stroke(); return; }
  for (const { role, from, to } of arcs) {
    g.strokeStyle = ROLE_COLORS[role];
    g.beginPath(); g.arc(x, y, middle, from, to); g.stroke();
  }
  if (arcs.length < 2) return;
  g.strokeStyle = INSIDE; g.lineWidth = clamp(r * .08, .8, 2); // thin cuts part the arcs
  g.beginPath();
  for (const { from } of arcs) {
    g.moveTo(x + Math.cos(from) * (r - width), y + Math.sin(from) * (r - width));
    g.lineTo(x + Math.cos(from) * r, y + Math.sin(from) * r);
  }
  g.stroke();
}

/**
 * The circle of a task with the centre (x, y) and the radius r: the only place that draws it. `tint` is the part of each
 * colouring in the picture, the rest is the colour of the state.
 */
function paintTask(painter: Painter, n: TaskNode, x: number, y: number, r: number, shade: number, focused: boolean, tint: Tint) {
  const { g } = painter, { color, active } = STATE_LOOKS[n.state];
  const byRole = tint.role, byBlend = tint.blend, byState = Math.max(0, 1 - byRole - byBlend);
  let glow = active ? .75 * byState : 0;
  if (focused) glow = 1;
  if (glow) { g.globalAlpha = shade * glow; g.drawImage(glowOf(painter, byState > .5 ? color : NO_TICKETS.role), x - r * 2.1, y - r * 2.1, r * 4.2, r * 4.2); }
  const detail = smooth(5, 8.5, r); // far away a circle is a plain dot of its colour
  g.globalAlpha = shade;
  const inside = mix(INSIDE, mix(color, BG, .9 - .7 * detail), byRole / Math.max(.001, 1 - byBlend));
  const shares = byBlend > 0 ? roleShares(n.tickets) : [];
  g.fillStyle = byBlend > 0 ? mix(shares.length ? blendOf(shares) : NO_TICKETS.blend, inside, byBlend) : inside;
  dot(g, x, y, r); g.fill();
  if (byState > .01) {
    g.globalAlpha = shade * byState;
    g.strokeStyle = focused ? mix('#ffffff', color, .6) : color;
    g.lineWidth = clamp(r * .11, 1, 3) + (focused ? .8 : 0);
    dot(g, x, y, Math.max(.1, r - g.lineWidth / 2)); g.stroke();
  }
  if (byRole > .01) { g.globalAlpha = shade * byRole; drawShares(g, n, x, y, r); }
  if (byBlend > .01 && focused) { g.globalAlpha = shade * byBlend; g.strokeStyle = '#ffffff'; g.lineWidth = 2; dot(g, x, y, Math.max(.1, r - 1)); g.stroke(); }
  if (detail > .02) {
    const half = r * (.58 - .1 * (byRole + byBlend)); // the icon leaves room for the ring and does not outshine it
    g.globalAlpha = shade * detail * (1 - .3 * byRole - byBlend);
    drawIcon(painter, n.state, x - half, y - half, half * 2);
    // Its dark shape: no second colour on the mixture.
    if (byBlend > .01) { g.globalAlpha = shade * detail * byBlend * .6; drawIcon(painter, n.state, x - half, y - half, half * 2, true); }
  }
}

/** The mark of a task that the reader has put to its place in a tile, with the centre (x, y); `r` is the radius of the task. */
function paintPin(g: CanvasRenderingContext2D, x: number, y: number, r: number, shade: number) {
  g.globalAlpha = shade; g.fillStyle = '#e4e9e9'; g.strokeStyle = BG; g.lineWidth = 1.5;
  dot(g, x, y, Math.max(2.2, r * .17)); g.fill(); g.stroke();
}

/** Where a node is drawn and what: here, and only here, a task is chosen to be a circle or a snowman. */
function drawNode(painter: Painter, graph: Graph, n: GraphNode, k: number, width: number, height: number, look: GraphLook) {
  const r = n.r * n.vis * k, { sx: x, sy: y } = n;
  if (r < .3 || x < -r * 3 || x > width + r * 3 || y < -r * 3 || y > height + r * 3) return;
  const shade = n.vis * (.13 + .87 * n.lit), focused = n === graph.focus, figure = figureOf(n.kind, r, look, nearnessOf(y, height));
  if (n.kind === 'ticket') paintTicket(painter, n, x, y, r, shade, focused, graph.tint);
  else if (look) paintSnowman(painter, n, x, y, figure, look, shade, focused);
  else {
    paintTask(painter, n, x, y, r, shade, focused, graph.tint);
    painter.dressing?.overCircle(painter.g, n, x, y, r, shade, graph.tint.role);
  }
  if (n.kind === 'task' && graph.options.view === 'tiles' && (n.held || (n.pin && !n.trip))) {
    const at = pointNow(n, figure, r * .72, -r * .72);
    paintPin(painter.g, x + at.x, y + at.y, r, shade);
  }
}

/** The shadows lie under the lines and under all snowmen. */
function drawShadows(painter: Painter, graph: Graph, k: number, width: number, height: number, look: GraphLook) {
  for (const n of graph.tasks) {
    const figure = figureOf(n.kind, n.r * n.vis * k, look, nearnessOf(n.sy, height)), reach = figure.r * SHADOW_REACH;
    // A shadow runs down and to the right of its snowman.
    if (n.vis < .01 || figure.r < 3 || n.sx + reach < 0 || n.sx - figure.r > width || n.sy + reach < 0 || n.sy - figure.r > height) continue;
    paintShadow(painter.g, n, n.sx, n.sy, figure, painter.color, n.vis * (.1 + .9 * n.lit) * .62);
  }
}

/**
 * The circles and figures, the bright ones over the dim ones. Among snowmen the near ones, lower on the screen, stand over
 * the far ones, and the dots of the tickets lie over all of them, so that none is hidden.
 */
function drawNodes(painter: Painter, graph: Graph, k: number, width: number, height: number, look: GraphLook) {
  const layers = look ? [[...graph.tasks].sort((a, b) => a.sy - b.sy), graph.tickets] : [graph.nodes];
  for (const layer of layers) {
    for (const bright of [false, true]) for (const n of layer) if (n.vis >= .01 && (n.lit > .5) === bright) drawNode(painter, graph, n, k, width, height, look);
  }
}

export interface DrawFrame {
  cam: Camera;
  /** The size of the canvas in CSS pixels. */
  width: number;
  height: number;
  /** How far the picture is between the last two ticks; 1 when nothing moves. */
  part: number;
  /** Nothing moves: the names are set on whole pixels. */
  still: boolean;
  /** What the tasks are drawn as. */
  look: GraphLook;
  /** The regions of all views, also of one that fades out. */
  fields: readonly Field[];
}

/** Draws the whole graph and keeps the places of the circles in the window (`sx`, `sy`). */
export function drawGraph(painter: Painter, graph: Graph, { cam, width, height, part, still, look, fields }: DrawFrame) {
  const { g, dpr } = painter, sizeOf = labelSizes(painter);
  painter.color = graph.options.color;
  painter.field = graph.field;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.globalAlpha = 1;
  g.clearRect(0, 0, width, height);
  for (const n of graph.nodes) {
    if (n.vis < .01 && !n.on) continue;
    const { x, y } = seenAt(n, part);
    n.sx = x * cam.k + cam.x; n.sy = y * cam.k + cam.y;
  }
  painter.dressing?.begin(graph);
  for (const field of fields) field.draw(painter, cam);
  if (look) drawShadows(painter, graph, cam.k, width, height, look);
  drawEdges(painter, graph, cam.k, width, height, look, Math.min(1, fields.reduce((s, { alpha }) => s + alpha, 0)));
  drawNodes(painter, graph, cam.k, width, height, look);
  const names = painter.dressing?.names;
  if (names) names.length = 0;
  for (const n of graph.nodes) {
    if (n.labelA < .02) continue;
    const picture = labelPicture(painter, n, n.side > 3);
    let [x, y] = labelBoxIn(graph, n, n.side, figureOf(n.kind, n.r * cam.k, look, nearnessOf(n.sy, height)), cam, sizeOf);
    if (still) { x = Math.round(x * dpr) / dpr; y = Math.round(y * dpr) / dpr; }
    g.globalAlpha = n.labelA * n.vis;
    g.drawImage(picture.canvas, x, y, picture.w, picture.h);
    names?.push([x, y, picture.w, picture.h]);
  }
}

/**
 * One step of the fading and growing of circles, lines and names; true while something is on the way.
 * `slow` and `quick` are the shares of the way made in this step; 1 puts everything at its goal.
 */
export function easeLooks(graph: Graph, slow: number, quick: number): boolean {
  let busy = false;
  for (const key of ['role', 'blend'] as const) busy = ease(graph.tint, key, graph.options.color === key ? 1 : 0, slow) || busy;
  for (const n of graph.nodes) {
    busy = ease(n, 'vis', n.on ? 1 : 0, slow) || busy;
    busy = ease(n, 'lit', n.litTo, quick) || busy;
    // A circle that is not drawn takes its size at once: growing it unseen would only ask for empty frames.
    busy = ease(n, 'r', n.rTo, n.on || n.vis ? slow : 1, .02) || busy;
    if (ease(n, 'labelA', n.on ? n.labelTo : 0, quick, .02)) busy = true;
    else if (n.next && n.labelA === 0) { n.side = n.next.side; n.labelTo = n.next.strength; n.next = null; busy = true; }
  }
  for (const e of graph.edges) {
    // With the tickets shown, their own links stand for the links through tickets.
    busy = ease(e, 'vis', e.on && !(e.kind === 'via' && graph.options.mode === 'tickets') ? 1 : 0, slow) || busy;
    busy = ease(e, 'lit', e.litTo, quick) || busy;
    busy = ease(e, 'hi', e.hiTo, quick) || busy;
  }
  return busy;
}
