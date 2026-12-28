/** -1 is a closed item, which has no frame; 0 to 5 are the steps of the scale from lime to red. */
export type AgeStep = -1 | 0 | 1 | 2 | 3 | 4 | 5;

/** Example borders of the steps, in days (the owner has not fixed them yet). */
export const AGE_STEP_DAYS = [1, 3, 7, 14, 30] as const;

export const AGE_STEP_LABELS = ['today', '1\u20133 days', '3\u20137 days', '7\u201314 days', '14\u201330 days', '30 days or more'] as const;

const DAY_MS = 86_400_000;

const CLOSED_STATES: readonly string[] = ['DONE', 'REJECTED', 'CANCELLED'];

/** How old an item is: the calendar time since its last update, in the six steps of the scale; closed items are -1. */
export function ageStep(state: string, updatedAt: string, now: string): AgeStep {
  if (CLOSED_STATES.includes(state)) {
    return -1;
  }
  const days = (Date.parse(now) - Date.parse(updatedAt)) / DAY_MS;
  const step = AGE_STEP_DAYS.filter((border) => days >= border).length;
  return step as AgeStep;
}

/** The time since `updatedAt` as `6m`, `56m`, `12h`, `3d 2h`. */
export function formatAge(updatedAt: string, now: string): string {
  const minutes = Math.max(0, Math.floor((Date.parse(now) - Date.parse(updatedAt)) / 60_000));
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  return hours < 48 ? `${hours}h` : `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

const MONTEVIDEO = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Montevideo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** A UTC moment from the API as Montevideo time, `2026-12-14 15:00`; the zone of the computer does not matter. */
export function formatMoment(iso: string): string {
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso);
  const parts: Record<string, string> = {};
  for (const part of MONTEVIDEO.formatToParts(new Date(hasZone ? iso : `${iso}Z`))) {
    parts[part.type] = part.value;
  }
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}
