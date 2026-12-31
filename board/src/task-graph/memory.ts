// What is kept of the graph while its window is closed. It imports nothing of the graph but types: the page makes an empty
// one before the code of the graph has come.
import type { TaskState } from '../model.ts';
import type { GraphOptions } from './forces.ts';
import type { Share } from './places.ts';

export const LAYERS: readonly { name: string; states: readonly TaskState[] }[] = [
  { name: 'Start', states: ['NEW'] },
  { name: 'In work', states: ['IN_PROGRESS', 'PAUSED', 'BLOCKED', 'IN_REVIEW'] },
  { name: 'Finished', states: ['DONE', 'CANCELLED'] },
];
/** The order of the tiles of each layer. */
export type Orders = readonly (readonly TaskState[])[];

/** What the reader has moved: the order of a layer, or nothing for the one the view chooses, and the places of tasks. */
export interface Arrangement {
  orders: (readonly TaskState[] | null)[];
  /** By the number of the task. A place counts only in the state it was given in. */
  pins: Map<number, { state: TaskState; share: Share }>;
}
export const createArrangement = (): Arrangement => ({ orders: LAYERS.map(() => null), pins: new Map() });

/** Where the shown circles of one mode stood, which circles and links were shown and what the forces were set to. */
export interface Layout {
  shown: string;
  forces: string;
  places: Map<string, [number, number]>;
}
/** What outlives the graph, for as long as its owner keeps it. */
export interface GraphMemory {
  /** The places of the view `graph`. */
  layouts: Map<GraphOptions['mode'], Layout>;
  /** What the reader has moved in the view `tiles`. */
  tiles: Arrangement;
}

export const createGraphMemory = (): GraphMemory => ({ layouts: new Map(), tiles: createArrangement() });
