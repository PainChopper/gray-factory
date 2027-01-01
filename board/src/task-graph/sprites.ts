// The ready pictures of the graph: what is drawn once on a canvas of its own and then copied.
import type { Dressing } from './dressing.ts';
import type { LabelSurface } from './labels.ts';
import { clamp } from './numbers.ts';
import { BG, STATE_LOOKS } from './stateShapes.ts';
import type { ItemState } from '../model.ts';

export interface Painter extends LabelSurface {
  g: CanvasRenderingContext2D;
  /** Ready icons, glows and snowmen. */
  sprites: Map<string, HTMLCanvasElement>;
  /** What is drawn over the picture; `null`: nothing. */
  dressing: Dressing | null;
}

export function sprite(painter: Painter, key: string, size: number, paint: (t: CanvasRenderingContext2D) => void): HTMLCanvasElement {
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

/** Draws the icon of a state on `t` in a box of 20 by 20, `alpha` of it. `dark`: see `drawIcon`. */
export function paintIcon(t: CanvasRenderingContext2D, state: ItemState, dark = false, alpha = 1) {
  t.lineCap = t.lineJoin = 'round';
  for (const s of STATE_LOOKS[state].icon) {
    const path = new Path2D(s.d);
    t.globalAlpha = s.opacity * alpha;
    t.globalCompositeOperation = dark && s.hole ? 'destination-out' : 'source-over';
    if (s.fill && !(dark && s.glass)) { t.fillStyle = dark ? BG : s.fill; t.fill(path); }
    if (s.stroke) { t.strokeStyle = dark ? BG : s.stroke; t.lineWidth = s.width ?? 1; t.stroke(path); }
  }
}

/** `dark`: the shape of the icon in the colour of the background, to lie on a mixture. */
export function drawIcon(painter: Painter, state: ItemState, x: number, y: number, size: number, dark = false) {
  const px = clamp(Math.round(size * painter.dpr), 4, 512);
  painter.g.drawImage(sprite(painter, state + px + dark, px, (t) => {
    t.scale(px / 20, px / 20);
    paintIcon(t, state, dark);
  }), x, y, size, size);
}

export const glowOf = (painter: Painter, color: string) => sprite(painter, 'glow' + color, 128, (t) => {
  const grad = t.createRadialGradient(64, 64, 20, 64, 64, 64);
  grad.addColorStop(0, color + '80'); grad.addColorStop(.45, color + '30'); grad.addColorStop(1, color + '00');
  t.fillStyle = grad; t.fillRect(0, 0, 128, 128);
});
