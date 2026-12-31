// The names of the circles: ready pictures, placed so that they cover neither circles nor each other.
import type { Camera, View } from './camera.ts';
import { figureOf, nearnessOf, type Figure, type GraphLook } from './figure.ts';
import type { Field } from './field.ts';
import { familyOf, type Graph, type GraphNode } from './forces.ts';
import { clamp, smooth } from './numbers.ts';
import { rolePalette, type ColorMode } from './roles.ts';
import { BG } from './stateShapes.ts';

export const FONT = 'system-ui,"Segoe UI",sans-serif', MONO = 'Consolas,"Cascadia Mono",monospace';

export interface LabelSize { w: number; h: number }
/** The size of a name; `short`: the number alone. */
export type SizeOfLabel = (n: GraphNode, short: boolean) => LabelSize;
/** `ink`: the colour of the number; `wide`: the width the lines are broken at. */
export interface LabelPicture extends LabelSize { canvas: HTMLCanvasElement; dpr: number; ink: string; wide: number }
/** What a name needs to be drawn: a source of canvases, the pixel ratio and a cache. */
export interface LabelSurface {
  dpr: number;
  /** The colouring of the circles: the number of a ticket has the colour of its dot. */
  color: ColorMode;
  /** The regions of the view: a name is as wide as its region has room for. */
  field: Field | null;
  createCanvas: () => HTMLCanvasElement;
  labels: WeakMap<GraphNode, { full?: LabelPicture; short?: LabelPicture }>;
}

export function labelPicture(surface: LabelSurface, n: GraphNode, short: boolean): LabelPicture {
  const { dpr } = surface, kept = surface.labels.get(n) ?? {}, key = short ? 'short' : 'full';
  const ready = kept[key];
  const ink = n.kind === 'task' ? '#7fdcd5' : rolePalette(surface.color)[n.role];
  const wide = short ? 0 : surface.field?.regionOf(familyOf(n)).wide ?? 156;
  if (ready && ready.dpr === dpr && ready.ink === ink && ready.wide === wide) return ready;
  const canvas = surface.createCanvas(), t = canvas.getContext('2d');
  if (!t) throw new Error('No 2d context for a label');
  const isTask = n.kind === 'task', size = isTask ? 12 : 11, number = isTask ? '#' + n.id : n.id;
  const most = wide < 130 ? 3 : 2;
  const numberFont = `700 ${size}px ${MONO}`, textFont = `${isTask ? 500 : 400} ${size}px ${FONT}`;
  t.font = numberFont;
  const indent = t.measureText(number + ' ').width;
  t.font = textFont;
  const lines = [''];
  for (const word of short ? [] : n.title.split(' ')) {
    const last = lines[lines.length - 1];
    const room = wide - (lines.length === 1 ? indent : 0), next = last ? last + ' ' + word : word;
    if (t.measureText(next).width <= room || !last) lines[lines.length - 1] = next;
    else if (lines.length < most) lines.push(word);
    else { lines[most - 1] += '…'; break; }
  }
  for (let i = 0; i < lines.length; i++) {
    const room = Math.max(0, wide + 8 - (i ? 0 : indent));
    while (t.measureText(lines[i]).width > room) lines[i] = lines[i].replace(/…?$/, '').slice(0, -1) + '…';
  }
  const widths = lines.map((s, i) => t.measureText(s).width + (i ? 0 : indent));
  const w = Math.ceil(Math.max(...widths)) + 8, step = size + 3, h = lines.length * step + 5;
  canvas.width = Math.ceil(w * dpr); canvas.height = Math.ceil(h * dpr);
  t.scale(dpr, dpr);
  t.lineJoin = 'round'; t.lineWidth = 4; t.strokeStyle = BG + 'd9';
  for (const paint of ['strokeText', 'fillText'] as const) lines.forEach((s, i) => {
    let x = (w - widths[i]) / 2;
    const y = 1 + size + i * step;
    if (!i) {
      t.font = numberFont; t.fillStyle = ink;
      t[paint](number, x, y);
      x += indent;
    }
    t.font = textFont; t.fillStyle = '#e4e9e9'; t[paint](s, x, y);
  });
  const picture = { canvas, w, h, dpr, ink, wide };
  surface.labels.set(n, { ...kept, [key]: picture });
  return picture;
}

/** [x, y, width, height] */
export type Box = [number, number, number, number];

/** Places of a name: 0-3 below, above, right and left of the figure; 4-7 the same places for the number alone. */
export function labelBox(n: GraphNode, place: number, { top, bottom, side }: Pick<Figure, 'top' | 'bottom' | 'side'>, sizeOf: SizeOfLabel): Box {
  const { w, h } = sizeOf(n, place > 3), x = n.sx, y = n.sy;
  switch (place % 4) {
    case 0: return [x - w / 2, y + bottom + 2, w, h];
    case 1: return [x - w / 2, y - top - 2 - h, w, h];
    case 2: return [x + side + 3, y - h / 2, w, h];
    default: return [x - side - 3 - w, y - h / 2, w, h];
  }
}

/** The part of the window that a name keeps to: the region of its task. Nothing in `graph` and on the way. */
function roomOf(graph: Graph, n: GraphNode, cam: Camera) {
  const t = familyOf(n);
  if (!graph.field || t.trip) return null;
  const { left, right, top, bottom } = graph.field.nameRoomOf(t);
  return { left: left * cam.k + cam.x, right: right * cam.k + cam.x, top: top * cam.k + cam.y, bottom: bottom * cam.k + cam.y };
}

/** `labelBox` for a name above or below its circle that would leave the region at the side: it is moved back in. */
export function labelBoxIn(graph: Graph, n: GraphNode, place: number, figure: Figure, cam: Camera, sizeOf: SizeOfLabel): Box {
  const box = labelBox(n, place, figure, sizeOf), room = place % 4 < 2 ? roomOf(graph, n, cam) : null;
  if (!room) return box;
  const from = room.left + 1, to = room.right - box[2] - 1;
  if (to > from) box[0] = clamp(box[0], from, to);
  return box;
}

const hits = ([x, y, w, h]: Box, [a, b, c, d]: Box, slack: number) => x + slack < a + c && a < x + w - slack && y + slack < b + d && b < y + h - slack;

export interface LabelFrame {
  cam: Camera;
  width: number;
  height: number;
  view: View;
  look: GraphLook;
}

/** The places of the name of a snowman, the ones clear of its shadow first: above, left, right, below. */
const SNOWMAN_PLACES = [1, 3, 2, 0];

/** The place a snowman's name is tried at, `i`-th: the one it is shown at first, unless that is on the shadow. */
function snowmanPlace(n: GraphNode, i: number): number {
  const kept = n.labelA > .05 && n.side % 4 !== 0 ? [n.side % 4] : [];
  return [...kept, ...SNOWMAN_PLACES.filter((place) => !kept.includes(place))][i % 4] + (i > 3 ? 4 : 0);
}

/** Decides which names are shown and where (`labelTo`, `side`, `next`), by the places of the circles in the window. */
export function placeLabels(graph: Graph, { cam, width, height, view, look }: LabelFrame, sizeOf: SizeOfLabel) {
  const { focus, field } = graph, { k } = cam;
  const seen: { n: GraphNode; r: number; figure: Figure; strength: number; rank: number }[] = [];
  const figures: { n: GraphNode; box: Box }[] = [];
  for (const n of graph.nodes) {
    n.labelTo = 0; n.next = null;
    if (!n.on || n.sx < -200 || n.sx > width + 200 || n.sy < -60 || n.sy > height + 60) continue;
    const r = n.rTo * k, isTask = n.kind === 'task', near = focus !== null && n.litTo > 0;
    const figure = figureOf(n.kind, r, look, nearnessOf(n.sy, height));
    if (isTask || r > 5) figures.push({ n, box: [n.sx - figure.side, n.sy - figure.top, 2 * figure.side, figure.top + figure.bottom] });
    let strength = smooth(6.5, 7.6, isTask ? r : r * .8);
    // Where a region has room, small circles are named too.
    if (field && isTask) strength = Math.max(strength, smooth(44, 50, field.regionOf(n).cell * k));
    if (n === focus || (near && (isTask || focus.kind === 'ticket'))) strength = 1;
    const rank = (n === focus ? 1e6 : 0) + (near ? 1e3 : 0) + n.rTo + (n.labelA > .3 ? 3 : 0);
    if (strength > .02 && n.litTo) seen.push({ n, r, figure, strength, rank });
  }
  seen.sort((a, b) => b.rank - a.rank);
  const taken: Box[] = [];
  for (const { n, r, figure, strength } of seen) {
    const room = roomOf(graph, n, cam);
    let placed = false;
    const snowman = look !== null && n.kind === 'task';
    for (let i = 0; i < 8; i++) {
      const side = snowman ? snowmanPlace(n, i) : (n.side + i) % 4 + (i > 3 ? 4 : 0), box = labelBoxIn(graph, n, side, figure, cam, sizeOf);
      const slack = side === n.side && n.labelA > .3 ? 3 : 0; // a name that is already here gives way a little later
      if (n !== focus) {
        if (box[0] < view.w && box[0] + box[2] > view.w - 2) continue; // half under the panels or outside the window
        if (box[0] < 2 && box[0] + box[2] > 0) continue;
        if (room && (box[0] < room.left || box[0] + box[2] > room.right || box[1] < room.top || box[1] + box[3] > room.bottom + 1)) continue;
        if (taken.some((t) => hits(box, t, slack)) || figures.some((c) => c.n !== n && c.n.litTo && hits(box, c.box, slack))) continue;
      }
      taken.push(box);
      if (side !== n.side && n.labelA > .05) n.next = { side, strength }; // fades out here, then comes in at the other side
      else { n.side = side; n.labelTo = strength; }
      placed = true;
      break;
    }
    const hub = snowman ? 5 : 4; // the number alone: of a snowman above it, of a circle below
    if (!placed && r > 16) { n.side = hub; n.labelTo = strength; taken.push(labelBoxIn(graph, n, hub, figure, cam, sizeOf)); } // a hub always has its number
  }
}
