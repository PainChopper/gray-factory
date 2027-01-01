// What may be drawn over the picture of the graph, without moving anything in it. Only types: the graph knows nothing of
// what dresses it.
import type { Camera } from './camera.ts';
import type { Graph, TaskNode } from './forces.ts';
import type { Grid, GridRegion } from './grid.ts';
import type { Box } from './labels.ts';

/** Each method leaves the state of the canvas as it was. */
export interface Dressing {
  /** Before every picture; the places of the circles in the window are set. */
  begin: (graph: Graph) => void;
  /** Over the circle of a task with the centre (x, y) and the radius r; `byRole`: the part of the ring of roles in it. */
  overCircle: (g: CanvasRenderingContext2D, n: TaskNode, x: number, y: number, r: number, shade: number, byRole: number) => void;
  /** Over the frame of a column or a tile, under its head; `s`: the size of a pixel of the layout in the window. */
  overRegion: (g: CanvasRenderingContext2D, cam: Camera, region: GridRegion, s: number) => void;
  /** Over all columns and tiles but a dragged one. */
  overRegions: (g: CanvasRenderingContext2D, cam: Camera, grid: Grid) => void;
  /** The boxes of the names of the last picture, in pixels of the canvas; the graph fills it. */
  names: Box[];
}
