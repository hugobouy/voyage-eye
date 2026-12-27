import type { LngLat } from './journey.ts';

// Web Mercator, the projection of the maps: a straight or smooth line here is straight or smooth on screen.

/** From 0 to 1 over the whole world, from the top left. */
export interface Point {
  x: number;
  y: number;
}

export function toWorld([lng, lat]: LngLat): Point {
  return { x: (lng + 180) / 360, y: 0.5 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI) };
}

export function toLngLat({ x, y }: Point): LngLat {
  return [x * 360 - 180, (Math.atan(Math.sinh((0.5 - y) * 2 * Math.PI)) * 180) / Math.PI];
}
