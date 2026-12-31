// A task as a snowman, of snow or of sand, and its long shadow in the colours of the roles of its tickets.
import { BODY, HEAD, SNOWMAN_NODE, SNOWMAN_SIZE, type Figure, type GraphLook } from './figure.ts';
import type { TaskNode } from './forces.ts';
import { clamp, smooth } from './numbers.ts';
import type { Place } from './places.ts';
import { NO_TICKETS, roleShares, shadowStops, type ColorMode } from './roles.ts';
import { moveOf, poseOf, puffOf } from './run.ts';
import { glowOf, paintIcon, sprite, type Painter } from './sprites.ts';
import { STATE_LOOKS } from './stateShapes.ts';
import type { ItemState } from '../model.ts';

type Look = Exclude<GraphLook, null>;

/** The way of the shadows, down and to the right. */
const LIGHT = Math.PI * .17;
/** A shadow reaches this many radii from the place of its snowman, with room for its width. */
export const SHADOW_REACH = 5;

/** From the lit side of a ball to its dark edge. */
const BALL_COLORS: Record<Look, [number, string][]> = {
  snow: [[0, '#ffffff'], [.55, '#e3ecf2'], [.88, '#a9bccb'], [1, '#8299ac']],
  warm: [[0, '#fff0c4'], [.55, '#e9c57c'], [.88, '#bd9150'], [1, '#916b37']],
};

/** The sizes of the ready pictures go in steps of the square root of 2: a zoom makes no picture for every frame. */
const pictureSize = (px: number) => clamp(Math.round(2 ** (Math.ceil(2 * Math.log2(Math.max(1, px))) / 2)), 32, 1024);

function ball(t: CanvasRenderingContext2D, look: Look, { x, y, r }: { x: number; y: number; r: number }) {
  const shade = t.createRadialGradient(x - r * .38, y - r * .42, r * .1, x, y, r);
  for (const [at, color] of BALL_COLORS[look]) shade.addColorStop(at, color);
  t.fillStyle = shade; t.beginPath(); t.arc(x, y, r, 0, 7); t.fill();
  if (look !== 'warm') return;
  // Grains of sand, the same on every ball: they spiral out from the middle.
  for (let i = 1; i <= 46; i++) {
    const far = r * .92 * Math.sqrt(i / 46), angle = i * 2.4;
    t.fillStyle = i % 3 ? '#7d5a2a66' : '#fff6d8aa';
    t.beginPath(); t.arc(x + Math.cos(angle) * far, y + Math.sin(angle) * far, i % 4 ? .8 : 1.2, 0, 7); t.fill();
  }
}

/** A straw hat on the head and dark glasses: what the sand snowman wears. */
function summerThings(t: CanvasRenderingContext2D) {
  t.fillStyle = '#e8b84a';
  t.beginPath(); t.ellipse(50, 13, 27, 6, -.06, 0, 7); t.fill();
  t.fillStyle = '#f2cd68';
  t.beginPath(); t.moveTo(37, 13); t.bezierCurveTo(37, -3, 63, -3, 63, 12); t.fill();
  t.strokeStyle = '#c2452f'; t.lineWidth = 3.4;
  t.beginPath(); t.moveTo(38, 10.4); t.quadraticCurveTo(50, 12.6, 62, 9.4); t.stroke();
  t.strokeStyle = '#1b2227'; t.lineWidth = 1.6;
  t.beginPath(); t.moveTo(33, 20); t.lineTo(67, 20); t.stroke();
  t.fillStyle = '#1b2227';
  for (const x of [42.5, 56.5]) { t.beginPath(); t.ellipse(x, 22.4, 5.8, 4.4, 0, 0, 7); t.fill(); }
  t.strokeStyle = '#ffffffaa'; t.lineWidth = 1.2;
  for (const x of [42.5, 56.5]) { t.beginPath(); t.moveTo(x - 3.4, 22); t.lineTo(x - 1, 20); t.stroke(); }
}

/** The badge of the state on the body reaches this many units of the picture to every side of the middle of the body. */
const BADGE = 50 / SNOWMAN_SIZE;
/** The badge of a small snowman comes in by this many steps: each step is a picture of its own. */
const BADGE_STEPS = 4;

/** The ready picture of a snowman with `badge` of the steps of its badge. */
const picture = (painter: Painter, look: Look, state: ItemState, px: number, badge: number) => sprite(painter, `man ${look} ${state} ${px} ${badge}`, px, (t) => {
  t.scale(px / 100, px / 100);
  ball(t, look, BODY); ball(t, look, HEAD);
  // The scarf has the colour of the state.
  t.strokeStyle = STATE_LOOKS[state].color; t.lineCap = 'round'; t.lineWidth = 8;
  t.beginPath(); t.ellipse(50, 40, 17, 5, 0, .1, Math.PI - .1); t.stroke();
  t.lineWidth = 7; t.beginPath(); t.moveTo(62, 43); t.lineTo(67, 56); t.stroke();
  if (look === 'warm') summerThings(t);
  else {
    t.fillStyle = '#27323a';
    for (const x of [43, 55]) { t.beginPath(); t.arc(x, 22, 2.4, 0, 7); t.fill(); }
  }
  t.fillStyle = '#f08a3c'; t.beginPath(); t.moveTo(49, 25); t.lineTo(64, 29); t.lineTo(49, 30); t.fill();
  if (!badge) return;
  t.translate(BODY.x - BADGE, BODY.y - BADGE); t.scale(BADGE / 10, BADGE / 10);
  paintIcon(t, state, false, badge / BADGE_STEPS);
});

/** Turns the canvas to the pose of a snowman whose node is at (x, y), and gives the place of the node on it; the caller restores it. */
function strike(g: CanvasRenderingContext2D, n: TaskNode, x: number, y: number, figure: Figure): Place {
  const move = moveOf(n, figure);
  if (!move) return { x, y };
  g.translate(x, y); g.transform(...move);
  return { x: 0, y: 0 };
}

/** The black toe of a galosh, of the foot that is in the air. */
function paintToe(g: CanvasRenderingContext2D, lean: number, x: number, y: number, { r, bottom }: Figure) {
  const up = Math.abs(lean);
  if (up < .05) return;
  g.fillStyle = '#0b0d0f'; g.strokeStyle = '#9fb0bb'; g.lineWidth = r * .05;
  g.beginPath(); g.ellipse(x - Math.sign(lean) * r * .42, y + bottom - r * .06, r * .34, r * .24 * up, 0, 0, 7); g.fill(); g.stroke();
}

/** The puff of snow or sand from under a snowman that has sat down. */
function paintPuff(g: CanvasRenderingContext2D, n: TaskNode, x: number, y: number, figure: Figure, look: Look, shade: number) {
  const puff = puffOf(n, figure);
  if (!puff) return;
  g.globalAlpha = shade * puff.alpha;
  g.fillStyle = BALL_COLORS[look][1][1];
  // One path: where the balls lie on each other the puff is not thicker.
  g.beginPath();
  for (const ball of puff.balls) { g.moveTo(x + ball.x + ball.r, y + ball.y); g.arc(x + ball.x, y + ball.y, ball.r, 0, 7); }
  g.fill();
}

/** The snowman of a task whose node is at (x, y): the only place that draws it. */
export function paintSnowman(painter: Painter, n: TaskNode, x: number, y: number, figure: Figure, look: Look, shade: number, focused: boolean) {
  const { g } = painter, { r } = figure, size = r * SNOWMAN_SIZE;
  paintPuff(g, n, x, y, figure, look, shade);
  g.save();
  const at = strike(g, n, x, y, figure);
  g.globalAlpha = shade;
  if (focused) g.drawImage(glowOf(painter, STATE_LOOKS[n.state].color), at.x - r * 2.4, at.y - r * 2.4, r * 4.8, r * 4.8);
  const badge = Math.round(smooth(5, 8.5, r) * BADGE_STEPS);
  g.drawImage(picture(painter, look, n.state, pictureSize(size * painter.dpr), badge), at.x - size / 2, at.y - size * SNOWMAN_NODE / 100, size, size);
  paintToe(g, poseOf(n)?.lean ?? 0, at.x, at.y, figure);
  g.restore();
}

/** The shadow flows from the colour of one role to the next; a task without tickets casts a grey one. */
export function paintShadow(g: CanvasRenderingContext2D, n: TaskNode, x: number, y: number, figure: Figure, color: ColorMode, alpha: number) {
  const { r } = figure, length = r * 4.2;
  g.save();
  const foot = strike(g, n, x, y, figure);
  g.translate(foot.x, foot.y + r * .85); g.rotate(LIGHT);
  const stops = shadowStops(roleShares(n.tickets), color);
  if (stops.length) {
    const fill = g.createLinearGradient(0, 0, length, 0);
    for (const [at, stop] of stops) fill.addColorStop(at, stop);
    g.fillStyle = fill;
  } else g.fillStyle = NO_TICKETS[color === 'blend' ? 'blend' : 'role'];
  g.globalAlpha = alpha;
  g.beginPath();
  g.ellipse(length * .34, 0, length * .36, r * .55, 0, 0, 7);
  g.ellipse(length * .8, 0, length * .2, r * .36, 0, 0, 7);
  g.fill();
  g.restore();
}
