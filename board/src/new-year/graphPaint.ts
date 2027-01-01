// The New Year things drawn on the canvas of the task graph: snow on the circles and on the columns and tiles, a hat on the
// largest circle and a snowman, or Santa, where a column or a layer has room. Nothing here asks for a frame.
import type { Dressing } from '../task-graph/dressing.ts';
import type { Graph, TaskNode } from '../task-graph/forces.ts';
import type { Box } from '../task-graph/boxes.ts';
import { smooth } from '../task-graph/numbers.ts';
import type { GraphDress } from './choice.ts';
import { hostOf, largestOf, standIn } from './graphHost.ts';
import hatArt from './art/hat.svg?inline';
import santaArt from './art/santa.svg?inline';
import snowmanArt from './art/snowman.svg?inline';
import wide1Art from './art/wide-1.svg?inline';
import wide2Art from './art/wide-2.svg?inline';

/** A drawing of the look, made once at the size it is drawn from. */
async function picture(url: string, w: number, h: number): Promise<HTMLCanvasElement> {
  const image = new Image(w, h);
  image.src = url;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')?.drawImage(image, 0, 0, w, h);
  return canvas;
}

const FIGURES = { snow: { w: 120, h: 130, most: 1 }, warm: { w: 190, h: 232, most: .95 } };

export async function loadPictures() {
  const [hat, santa, snowman, wide1, wide2] = await Promise.all([
    picture(hatArt, 272, 224), picture(santaArt, 570, 696), picture(snowmanArt, 360, 390), picture(wide1Art, 1140, 60), picture(wide2Art, 1140, 60),
  ]);
  return { hat, snow: snowman, warm: santa, wide1, wide2 };
}
export type Pictures = Awaited<ReturnType<typeof loadPictures>>;

/** A drift over the top of a circle, with three droops of its own for every task. Every arc of a ring of roles stays in sight. */
function snowOn(g: CanvasRenderingContext2D, fill: CanvasGradient, id: number, x: number, y: number, r: number, shade: number, byRole: number) {
  const seen = shade * smooth(6, 8.5, r); // none on small circles
  if (seen < .01) return;
  const from = 1.15 * Math.PI, to = 1.85 * Math.PI;
  const at = (a: number, d: number): [number, number] => [Math.cos(a) * d, Math.sin(a) * d];
  g.save();
  g.globalAlpha = seen;
  g.translate(x, y);
  g.scale(r, r);
  g.beginPath();
  g.moveTo(...at(from, 1));
  g.bezierCurveTo(...at(from + .12, 1.2), -.42, -1.24, .02 * Math.sin(id), -1.23);
  g.bezierCurveTo(.42, -1.24, ...at(to - .12, 1.2), ...at(to, 1));
  const step = (to - from) / 3;
  for (let i = 0; i < 3; i++) {
    const a = to - i * step, deep = .74 + .33 * byRole + .09 * (1 - .7 * byRole) * Math.sin(id * 1.7 + i * 2.1);
    g.bezierCurveTo(...at(a - step * .3, deep), ...at(a - step * .7, deep), ...at(a - step, i === 2 ? 1 : .9 + .1 * byRole));
  }
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.restore();
}

function hatOn(g: CanvasRenderingContext2D, hat: HTMLCanvasElement, x: number, y: number, r: number, shade: number, byRole: number) {
  if (r < 6) return;
  const w = 1.5 * r, h = w * hat.height / hat.width, dpr = g.getTransform().a;
  g.save();
  g.globalAlpha = shade;
  g.translate(x - (.5 + .12 * byRole) * r, y - (.78 + .32 * byRole) * r);
  g.rotate(-.5);
  // Parts the white of the hat from the snow.
  g.shadowColor = '#05090cb0';
  g.shadowBlur = .16 * r * dpr;
  g.shadowOffsetY = .06 * r * dpr;
  g.drawImage(hat, -w * .46, -h * .72, w, h);
  g.restore();
}

export function createDressing({ weather, capped, hat, snowBalls }: GraphDress, pictures: Pictures, names: Dressing['names']): Dressing {
  let graph: Graph | null = null;
  let largest: TaskNode | null = null;
  let snowFill: CanvasGradient | null = null;
  return {
    names,
    begin(next) {
      graph = next;
      largest = hat ? largestOf(next.tasks) : null;
    },
    overCircle(g, n, x, y, r, shade, byRole) {
      if (snowBalls) {
        if (!snowFill) {
          snowFill = g.createLinearGradient(0, -1.24, 0, -.5);
          snowFill.addColorStop(0, '#fff');
          snowFill.addColorStop(.5, '#e6f0fb');
          snowFill.addColorStop(1, '#a9c4de');
        }
        snowOn(g, snowFill, n.id, x, y, r, shade, byRole);
      }
      if (n === largest) hatOn(g, pictures.hat, x, y, r, shade, byRole);
    },
    overRegion(g, cam, region, s) {
      if (!capped) return;
      const { x, y, w } = region.out;
      g.drawImage(region.members.length % 2 ? pictures.wide1 : pictures.wide2, x * cam.k + cam.x + s, y * cam.k + cam.y - 8.5 * s, w * cam.k - 2 * s, 16 * s);
    },
    overRegions(g, cam, grid) {
      if (!graph) return;
      const { view } = graph.options;
      // The regions fade out after their view has gone: the layers tell which one it was.
      const layered = view === 'tiles' || (view !== 'kanban' && grid.layersAlpha > .5);
      const s = grid.z * cam.k;
      const inWindow = ({ x, y, w, h }: Box): Box => ({ x: x * cam.k + cam.x, y: y * cam.k + cam.y, w: w * cam.k, h: h * cam.k });
      const regions = [...grid.regions.values()];
      const areas = layered
        ? grid.layers.map((layer) => ({ box: inWindow(layer.out), members: layer.states.length }))
        : regions.map((r) => ({ box: inWindow(r.out), members: r.members.length }));
      const things: Box[] = [
        ...graph.liveNodes.map((n) => {
          const r = n.r * cam.k;
          return { x: n.sx - r, y: n.sy - r, w: 2 * r, h: 2 * r };
        }),
        ...names.map(([x, y, w, h]) => ({ x, y, w, h })),
        ...layered ? regions.map((r) => inWindow(r.out)) : [],
      ];
      const host = hostOf(layered ? 'layers' : 'columns', areas, things, s);
      const size = FIGURES[weather];
      const place = host && standIn(host.box, host.free, size, s, size.most);
      if (place) g.drawImage(pictures[weather], place.x, place.y, place.w, place.h);
    },
  };
}
