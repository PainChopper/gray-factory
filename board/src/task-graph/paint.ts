// The picture of the graph on a canvas that is given from outside.
import { ease, type Camera } from './camera.ts';
import { familyOf, type Graph, type GraphEdge, type GraphNode, type TaskNode, type TicketNode, type Tint } from './forces.ts';
import { labelBox, labelPicture, type LabelSurface, type SizeOfLabel } from './labels.ts';
import { clamp, smooth } from './numbers.ts';
import { BLEND_COLORS, blendOf, NO_TICKETS, ringArcs, ROLE_COLORS, roleShares } from './roles.ts';
import { BG, STATE_LOOKS } from './stateShapes.ts';
import type { ItemState } from '../model.ts';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mixed = new Map<string, string>();
/** `t` of colour `a` over colour `b`, in 32 steps. */
function mix(a: string, b: string, t: number): string {
  const step = Math.round(clamp(t, 0, 1) * 32), key = a + b + step;
  let c = mixed.get(key);
  if (!c) {
    const x = rgb(a), y = rgb(b);
    mixed.set(key, c = '#' + x.map((v, i) => Math.round(y[i] + (v - y[i]) * step / 32).toString(16).padStart(2, '0')).join(''));
  }
  return c;
}

export interface Painter extends LabelSurface {
  g: CanvasRenderingContext2D;
  /** Ready icons and glows. */
  sprites: Map<string, HTMLCanvasElement>;
}

export const createPainter = (g: CanvasRenderingContext2D, dpr: number, createCanvas: () => HTMLCanvasElement): Painter =>
  ({ g, dpr, createCanvas, color: 'state', sprites: new Map(), labels: new WeakMap() });

/** The sizes of the names, for `placeLabels`. */
export const labelSizes = (painter: Painter): SizeOfLabel => (n, short) => labelPicture(painter, n, short);

function sprite(painter: Painter, key: string, size: number, paint: (t: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let c = painter.sprites.get(key);
  if (!c) {
    c = painter.createCanvas(); c.width = c.height = size;
    const t = c.getContext('2d');
    if (!t) throw new Error('No 2d context for a sprite');
    paint(t);
    if (painter.sprites.size > 600) painter.sprites.clear();
    painter.sprites.set(key, c);
  }
  return c;
}

/** `dark`: the shape of the icon in the colour of the background, to lie on a mixture. */
function drawIcon(painter: Painter, state: ItemState, x: number, y: number, size: number, dark = false) {
  const px = clamp(Math.round(size * painter.dpr), 4, 512);
  painter.g.drawImage(sprite(painter, state + px + dark, px, (t) => {
    t.scale(px / 20, px / 20); t.lineCap = t.lineJoin = 'round';
    for (const s of STATE_LOOKS[state].icon) {
      const path = new Path2D(s.d);
      t.globalAlpha = s.opacity;
      t.globalCompositeOperation = dark && s.hole ? 'destination-out' : 'source-over';
      if (s.fill && !(dark && s.glass)) { t.fillStyle = dark ? BG : s.fill; t.fill(path); }
      if (s.stroke) { t.strokeStyle = dark ? BG : s.stroke; t.lineWidth = s.width ?? 1; t.stroke(path); }
    }
  }), x, y, size, size);
}

const glowOf = (painter: Painter, color: string) => sprite(painter, 'glow' + color, 128, (t) => {
  const grad = t.createRadialGradient(64, 64, 20, 64, 64, 64);
  grad.addColorStop(0, color + '80'); grad.addColorStop(.45, color + '30'); grad.addColorStop(1, color + '00');
  t.fillStyle = grad; t.fillRect(0, 0, 128, 128);
});

const EDGE_LOOKS: Record<GraphEdge['kind'], { color: string; alpha: number }> = {
  via: { color: '#6d868f', alpha: .5 }, member: { color: '#7d929a', alpha: .3 }, ticket: { color: '#6d868f', alpha: .3 },
  related: { color: '#8da2d6', alpha: .9 }, blocks: { color: '#ffb454', alpha: .95 },
};

interface LineGroup { color: string; alpha: number; w: number; lines: number[] }

/** Lines of one look are drawn as one path. */
function drawEdges(painter: Painter, graph: Graph, k: number, width: number, height: number) {
  const { g } = painter;
  const groups = new Map<string, LineGroup>(), heads: { x: number; y: number; ux: number; uy: number; size: number; color: string; alpha: number }[] = [];
  const thick = clamp(Math.sqrt(k), .75, 1.7);
  for (const e of graph.edges) {
    if (e.vis < .01) continue;
    const { a, b } = e, look = EDGE_LOOKS[e.kind];
    if (Math.max(a.sx, b.sx) < 0 || Math.min(a.sx, b.sx) > width || Math.max(a.sy, b.sy) < 0 || Math.min(a.sy, b.sy) > height) continue;
    let { alpha } = look, line = .7;
    if (e.kind === 'via') { line = .7 + .55 * Math.log2(e.weight); alpha = Math.min(.8, .34 + .07 * Math.log2(e.weight)); }
    else if (e.kind === 'related') line = 2.2;
    else if (e.kind === 'blocks') line = 2.4;
    else if (e.kind === 'ticket') { line = .8; if (e.pair) alpha = .17; }
    alpha = (alpha + ((e.kind === 'ticket' || e.kind === 'member' ? .5 : 1) - alpha) * e.hi * .85) * // hundreds of ticket links must not merge into a blot
      e.vis * (.1 + .9 * e.lit);
    const step = Math.round(alpha * 32), hi = Math.round(e.hi * 4), direct = e.kind === 'related' || e.kind === 'blocks';
    if (!step) continue;
    const color = direct ? look.color : mix('#4fc9c0', look.color, hi / 4);
    const w = Math.round((line + hi / 4 * .7) * thick * 5) / 5;
    const key = `${direct ? 1 : 0}${hi}|${color}|${step}|${w}`;
    let group = groups.get(key);
    if (!group) groups.set(key, group = { color, alpha: step / 32, w, lines: [] });
    let bx = b.sx, by = b.sy;
    if (e.kind === 'blocks') {
      const dx = bx - a.sx, dy = by - a.sy, d = Math.hypot(dx, dy) || 1, size = 6 + 4 * thick, cut = b.r * k + 2;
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

function drawNode(painter: Painter, graph: Graph, n: GraphNode, k: number, width: number, height: number) {
  const r = n.r * n.vis * k, { sx: x, sy: y } = n;
  if (r < .3 || x < -r * 3 || x > width + r * 3 || y < -r * 3 || y > height + r * 3) return;
  const shade = n.vis * (.13 + .87 * n.lit), focused = n === graph.focus;
  if (n.kind === 'ticket') paintTicket(painter, n, x, y, r, shade, focused, graph.tint);
  else paintTask(painter, n, x, y, r, shade, focused, graph.tint);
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
}

/** Draws the whole graph and keeps the places of the circles in the window (`sx`, `sy`). */
export function drawGraph(painter: Painter, graph: Graph, { cam, width, height, part, still }: DrawFrame) {
  const { g, dpr } = painter, sizeOf = labelSizes(painter);
  painter.color = graph.options.color;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.globalAlpha = 1;
  g.clearRect(0, 0, width, height);
  for (const n of graph.nodes) {
    if (n.vis < .01 && !n.on) continue;
    const t = familyOf(n).held ? 1 : part;
    n.sx = (n.px + (n.x - n.px) * t) * cam.k + cam.x; n.sy = (n.py + (n.y - n.py) * t) * cam.k + cam.y;
  }
  drawEdges(painter, graph, cam.k, width, height);
  for (const bright of [false, true]) for (const n of graph.nodes) if (n.vis >= .01 && (n.lit > .5) === bright) drawNode(painter, graph, n, cam.k, width, height);
  for (const n of graph.nodes) {
    if (n.labelA < .02) continue;
    const picture = labelPicture(painter, n, n.side > 3);
    let [x, y] = labelBox(n, n.side, n.r * cam.k, sizeOf);
    if (still) { x = Math.round(x * dpr) / dpr; y = Math.round(y * dpr) / dpr; }
    g.globalAlpha = n.labelA * n.vis;
    g.drawImage(picture.canvas, x, y, picture.w, picture.h);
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
