export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** 0 up to `from`, 1 from `to`, a soft step between them. */
export function smooth(from: number, to: number, v: number): number {
  const t = clamp((v - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}
