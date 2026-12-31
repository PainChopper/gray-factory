// The colours of the graph and the state icons as canvas shapes, in a 20 by 20 box.
import type { ItemState } from '../model.ts';

export const BG = '#161a1d';

/**
 * In the dark shape of an icon, which lies on a mixture, a `glass` shape has a see-through ground: only its stroke stays.
 * A `hole` lies on a solid ground and is cut out of it.
 */
export interface IconShape { d: string; fill?: string; stroke?: string; width?: number; opacity: number; glass?: boolean; hole?: boolean }
/** `active`: a task in this state glows. */
export interface StateLook { color: string; active: boolean; icon: IconShape[] }

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const bar = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const fill = (d: string, color: string, opacity = 1): IconShape => ({ d, fill: color, opacity });
const line = (d: string, color: string, width: number): IconShape => ({ d, stroke: color, width, opacity: 1 });
const both = (d: string, inside: string, color: string, width: number): IconShape => ({ d, fill: inside, stroke: color, width, opacity: 1 });
const ring = (d: string, inside: string, color: string, width: number): IconShape => ({ ...both(d, inside, color, width), glass: true });
const hole = (shape: IconShape): IconShape => ({ ...shape, hole: true });

export const STATE_LOOKS: Record<ItemState, StateLook> = {
  NEW: { color: '#7dd3fc', active: false, icon: [fill('M10 2L12.3 7.7L18 10L12.3 12.3L10 18L7.7 12.3L2 10L7.7 7.7Z', '#7dd3fc'), fill(circle(10, 10, 2.2), '#e0f2fe')] },
  IN_PROGRESS: { color: '#38bdf8', active: true, icon: [ring(circle(10, 10, 7.5), '#38bdf822', '#38bdf8', 2), fill('M8.3 6.6L14.3 10L8.3 13.4Z', '#7dd3fc')] },
  PAUSED: { color: '#c084fc', active: false, icon: [ring(circle(10, 10, 7.5), '#c084fc24', '#c084fc', 2), fill(bar(7, 6.3, 2.2, 7.4, 1), '#fcd34d'), fill(bar(10.8, 6.3, 2.2, 7.4, 1), '#fcd34d')] },
  BLOCKED: { color: '#fb7185', active: true, icon: [both('M6.6 2.2H13.4L17.8 6.6V13.4L13.4 17.8H6.6L2.2 13.4V6.6Z', '#ef4444', '#fda4af', 1.2), hole(fill(bar(9.1, 5.6, 1.8, 5.5, .9), '#ffffff')), hole(fill(circle(10, 13.7, 1.15), '#ffffff'))] },
  IN_REVIEW: { color: '#e879f9', active: true, icon: [ring(circle(9, 9, 5.6), '#e879f926', '#e879f9', 2), line('M13.2 13.2L17.4 17.4', '#f0abfc', 2.4), fill(circle(7.4, 7.4, 1.4), '#fae8ff')] },
  DONE: { color: '#2ee8a5', active: false, icon: [fill(bar(3.2, 2.2, 2.2, 15.6, 1.1), '#ffd166'), fill(circle(4.3, 2.5, 1.4), '#ffe699'), fill('M5.4 3.4C8.8 2.1 12.2 4.9 17.2 3.5L15.6 7.8L17.2 12.1C12.2 13.5 8.8 10.7 5.4 12Z', '#2ee8a5'), fill('M5.4 3.4C8.6 2.3 11.4 4.3 15.6 4L14.8 6.4C11 6.8 8.4 5.2 5.4 6.2Z', '#86ffd4', .65), line('M8.5 7.7L10.3 9.4L13.6 6', '#0c2b22', 1.8)] },
  CANCELLED: { color: '#94a3b8', active: false, icon: [ring(circle(10, 10, 7.4), '#94a3b81c', '#94a3b8', 1.9), line('M5.2 14.8L14.8 5.2', '#fbbf24', 2.1)] },
  REJECTED: { color: '#f43f5e', active: false, icon: [ring(circle(10, 10, 7.6), '#f43f5e2c', '#f43f5e', 2), line('M6.8 6.8L13.2 13.2M13.2 6.8L6.8 13.2', '#fda4af', 2.2)] },
};
