/** When the two scroll buttons of the page are worth showing. */
export type Side = 'up' | 'down';

const ZONE = 32;
const WORTH = 160;

/** The edge of a window `height` px high that calls a button when the mouse is at `y`. */
export const edgeAt = (y: number, height: number): Side | null => (y < ZONE ? 'up' : y >= height - ZONE ? 'down' : null);

/** Up: the task cards are above the window. `lanesBottom` is null while there are no cards. */
export const upWorth = (lanesBottom: number | null): boolean => lanesBottom !== null && lanesBottom < 60;

/** Down: a quarter of the window or more to go to the header of the selected task; null while no task is selected. */
export const downWorth = (headTop: number | null, height: number): boolean => headTop !== null && headTop > Math.max(WORTH, height / 4);
