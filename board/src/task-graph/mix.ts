import { clamp } from './numbers.ts';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mixed = new Map<string, string>();
/** `t` of colour `a` over colour `b`, in 32 steps. */
export function mix(a: string, b: string, t: number): string {
  const step = Math.round(clamp(t, 0, 1) * 32), key = a + b + step;
  let c = mixed.get(key);
  if (!c) {
    const x = rgb(a), y = rgb(b);
    mixed.set(key, c = '#' + x.map((v, i) => Math.round(y[i] + (v - y[i]) * step / 32).toString(16).padStart(2, '0')).join(''));
  }
  return c;
}
