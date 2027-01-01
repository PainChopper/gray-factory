// The picture of the columns and the tiles, under the links and the circles.
import { sum, type Box } from './boxes.ts';
import type { Camera } from './camera.ts';
import type { Grid, GridRegion } from './grid.ts';
import { FONT, MONO } from './labels.ts';
import { mix } from './mix.ts';
import { smooth } from './numbers.ts';
import { drawIcon, type Painter } from './sprites.ts';
import { STATE_LOOKS } from './stateShapes.ts';

function panel(g: CanvasRenderingContext2D, cam: Camera, b: Box, radius: number, inside: string, border: string, width = 1) {
  g.beginPath(); g.roundRect(b.x * cam.k + cam.x, b.y * cam.k + cam.y, b.w * cam.k, b.h * cam.k, radius);
  g.fillStyle = inside; g.fill();
  g.strokeStyle = border; g.lineWidth = width; g.stroke();
}

/** The name of a layer and the number of its tasks. */
function drawLayer(g: CanvasRenderingContext2D, cam: Camera, name: string, out: Box, tasks: number, s: number) {
  panel(g, cam, out, 14 * s, '#1a1f23', '#2a3338');
  const x = out.x * cam.k + cam.x + 13 * s, y = out.y * cam.k + cam.y + 16 * s, title = name.toUpperCase();
  g.font = `600 ${12 * s}px ${FONT}`; g.fillStyle = '#8b979a'; g.textAlign = 'left';
  g.letterSpacing = `${1.4 * s}px`; g.fillText(title, x, y);
  const { width } = g.measureText(title);
  g.letterSpacing = '0px';
  g.font = `700 ${12.5 * s}px ${MONO}`; g.fillStyle = '#e4e9e9'; g.fillText(String(tasks), x + width + 5 * s, y);
}

/** The frame of a region with its head: in a line, or upright where the region is thin. */
function drawRegion(painter: Painter, grid: Grid, cam: Camera, r: GridRegion, s: number) {
  const { g } = painter, { color } = STATE_LOOKS[r.state], n = r.members.length, b = r.out, isLifted = grid.lift?.state === r.state;
  g.globalAlpha = grid.alpha * (n ? 1 : .55);
  let edge = grid.hot === r.state ? .4 : .2;
  if (isLifted) edge = .55;
  panel(g, cam, b, 11 * s, mix(color, isLifted ? '#232b30' : '#1b2125', .05), mix(color, '#2e373c', edge), isLifted ? 2 : 1);
  painter.dressing?.overRegion(g, cam, r, s);
  const x = b.x * cam.k + cam.x, y = b.y * cam.k + cam.y, w = b.w / grid.z;
  const flat = smooth(80, 112, w), upright = 1 - smooth(50, 80, w), base = g.globalAlpha;
  g.font = `700 ${11.5 * s}px ${MONO}`;
  if (flat > .02) {
    g.globalAlpha = base * flat;
    drawIcon(painter, r.state, x + 9 * s, y + 8.5 * s, 14 * s);
    g.fillStyle = color; g.textAlign = 'left'; g.fillText(r.state, x + 28 * s, y + 16 * s);
    g.fillStyle = '#e4e9e9'; g.textAlign = 'right'; g.fillText(String(n), x + b.w * cam.k - 10 * s, y + 16 * s);
  }
  if (upright > .02) {
    g.globalAlpha = base * upright;
    const middle = x + b.w * cam.k / 2;
    drawIcon(painter, r.state, middle - 7 * s, y + 9 * s, 14 * s);
    g.fillStyle = '#e4e9e9'; g.textAlign = 'center'; g.fillText(String(n), middle, y + 36 * s);
    g.save(); g.translate(middle, y + 52 * s); g.rotate(Math.PI / 2);
    g.fillStyle = color; g.textAlign = 'left'; g.fillText(r.state, 0, 0);
    g.restore();
  }
}

export function drawGrid(painter: Painter, grid: Grid, cam: Camera) {
  if (grid.alpha < .01) return;
  const { g } = painter;
  const s = grid.z * cam.k; // the size of a pixel of the layout in the window
  g.textBaseline = 'middle';
  if (grid.layersAlpha > .01) for (const { name, states, out } of grid.layers) {
    g.globalAlpha = grid.alpha * grid.layersAlpha;
    drawLayer(g, cam, name, out, sum(states, (state) => grid.regions.get(state)?.members.length ?? 0), s);
  }
  const regions = [...grid.regions.values()], lifted = regions.find((r) => grid.lift?.state === r.state);
  for (const r of regions) if (r !== lifted) drawRegion(painter, grid, cam, r, s);
  g.globalAlpha = grid.alpha;
  painter.dressing?.overRegions(g, cam, grid);
  // The dragged tile lies over the others, and over what dresses them.
  if (lifted) drawRegion(painter, grid, cam, lifted, s);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}
