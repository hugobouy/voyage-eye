export const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;

/** Goes from 0 to 1 while `value` goes from `start` to `end`, without a jump in speed or acceleration. */
export function ease(value: number, start: number, end: number): number {
  const t = Math.min(Math.max((value - start) / (end - start), 0), 1);
  return t * t * t * (t * (6 * t - 15) + 10);
}
