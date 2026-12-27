import type { LngLat } from './journey.ts';

const RADIANS_PER_DEGREE = Math.PI / 180;
export const METRES_PER_DEGREE = 111_195;

/** Metres. Treats the Earth as flat between the two points, which is accurate enough for neighbouring points. */
export function distance(a: LngLat, b: LngLat): number {
  const middleLatitude = ((a[1] + b[1]) / 2) * RADIANS_PER_DEGREE;
  return Math.hypot((a[0] - b[0]) * Math.cos(middleLatitude), a[1] - b[1]) * METRES_PER_DEGREE;
}
