// The picture of the sectors with their headings, under the links and the circles.
import type { Camera } from './camera.ts';
import { MONO } from './labels.ts';
import { mix } from './mix.ts';
import { smooth } from './numbers.ts';
import type { Pie, PieRegion } from './pie.ts';
import { HEADING, headingsBelow, headingsBeside, type Disc, type Heading, type Sector } from './sectors.ts';
import { drawIcon, type Painter } from './sprites.ts';
import { BG } from './stateShapes.ts';

/** The place of the icon or the dot before the name of a sector. */
const MARK = 18;
/** The width of a heading before its text can be measured: no monospace font is wider than 0.6 of its size. */
export const widthOf = (text: string) => MARK + text.length * 7.2;
export const headingText = (r: PieRegion) => `${r.name}  ${r.members.length}`;

/** Where the headings of the sectors stand around the circle; `zoom`: the pixels of the window to a pixel of the layout. */
export function headingsOf(sectors: readonly Sector[], widths: readonly number[], disc: Disc, zoom: number, size: Pie['size']): Heading[] {
  const list = sectors.map(({ from, to }, i) => ({ angle: (from + to) / 2, w: widths[i] }));
  // Near by, the headings stand farther away and leave room for the names of the tasks at the rim.
  const off = 16 + 64 * smooth(1.1, 1.9, zoom);
  return size.narrow ? headingsBelow(list, disc, off + 6, size.w) : headingsBeside(list, disc, off);
}

export function drawPie(painter: Painter, pie: Pie, cam: Camera) {
  if (pie.alpha < .01) return;
  const { g } = painter, { x: cx, y: cy, k } = cam, { regions, size } = pie, disc: Disc = { x: cx, y: cy, r: regions[0].now.r * k };
  g.globalAlpha = pie.alpha; g.lineWidth = 1;
  for (const { now: { from, to }, color } of regions) {
    const isEmpty = to - from < 1e-4;
    g.beginPath(); g.moveTo(cx, cy);
    if (isEmpty) g.lineTo(cx + Math.cos(from) * disc.r, cy + Math.sin(from) * disc.r);
    else { g.arc(cx, cy, disc.r, from, to); g.closePath(); g.fillStyle = mix(color, '#1b2125', .07); g.fill(); }
    g.strokeStyle = isEmpty ? color : mix(color, '#2e373c', .45); g.stroke();
  }

  g.font = `700 12px ${MONO}`; g.textAlign = 'left'; g.textBaseline = 'middle';
  const texts = regions.map(headingText);
  pie.headings = headingsOf(regions.map((r) => r.now), texts.map((text) => MARK + g.measureText(text).width), disc, pie.z * k, size);
  // All lines first: that of a heading stacked above others crosses them, and is to pass under their texts.
  for (const [i, { x, y, w, rimX, rimY }] of pie.headings.entries()) {
    g.strokeStyle = mix(regions[i].color, BG, .55);
    g.beginPath(); g.moveTo(rimX, rimY); g.lineTo(Math.max(x - 3, Math.min(x + w + 3, rimX)), y); g.stroke();
  }
  for (const [i, { x, y, w }] of pie.headings.entries()) {
    const { color, icon } = regions[i];
    g.fillStyle = BG; g.fillRect(x - 3, y - HEADING / 2 + 1, w + 6, HEADING - 2);
    if (icon) drawIcon(painter, icon, x, y - 7, 14);
    g.fillStyle = color;
    if (!icon) { g.beginPath(); g.arc(x + 6, y, 4, 0, 7); g.fill(); }
    g.fillText(texts[i], x + MARK, y + 1);
  }
  g.textBaseline = 'alphabetic';
}
