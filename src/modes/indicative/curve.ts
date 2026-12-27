import type { LngLat } from '../../core/journey.ts';
import { type Point, toLngLat, toWorld } from '../../core/mercator.ts';

/** Enough for a curve across the whole screen to look round in 4K. */
const STEPS = 64;

/**
 * A smooth line through all points, in order: a centripetal Catmull-Rom curve, which never makes a loop between two
 * points. Each point is in it unchanged, at `passes[i]`. Between two points alone, it is straight on the map.
 */
export function smoothLine(positions: LngLat[]): { line: LngLat[]; passes: number[] } {
  const line: LngLat[] = [];
  const passes: number[] = [];
  // A curve cannot go from a point to itself: points in the same place count as one.
  const distinct: LngLat[] = [];
  for (const position of positions) {
    const last = distinct.at(-1);
    if (last?.[0] !== position[0] || last[1] !== position[1]) distinct.push(position);
    passes.push((distinct.length - 1) * STEPS);
  }

  const points = distinct.map(toWorld);
  points.forEach((end, i) => {
    const start = points[i - 1];
    if (start) {
      // Before the first point and after the last one, the line goes straight on.
      const before = points[i - 2] ?? mirror(end, start);
      const after = points[i + 1] ?? mirror(start, end);
      for (let step = 1; step < STEPS; step++) {
        line.push(toLngLat(curvePoint(before, start, end, after, step / STEPS)));
      }
    }
    line.push(distinct[i] as LngLat);
  });
  return { line, passes };
}

const mirror = (point: Point, centre: Point): Point => ({ x: 2 * centre.x - point.x, y: 2 * centre.y - point.y });

/** Where the curve is between `b` and `c`, for `t` from 0 to 1. Barry and Goldman's formula. */
function curvePoint(a: Point, b: Point, c: Point, d: Point, t: number): Point {
  // "Centripetal": the time between two points is the square root of their distance.
  const timeB = pause(a, b);
  const timeC = timeB + pause(b, c);
  const timeD = timeC + pause(c, d);
  const time = timeB + t * (timeC - timeB);

  const ab = between(a, b, 0, timeB, time);
  const bc = between(b, c, timeB, timeC, time);
  const cd = between(c, d, timeC, timeD, time);
  return between(between(ab, bc, 0, timeC, time), between(bc, cd, timeB, timeD, time), timeB, timeC, time);
}

const pause = (a: Point, b: Point): number => Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y));

function between(a: Point, b: Point, timeA: number, timeB: number, time: number): Point {
  const share = (time - timeA) / (timeB - timeA);
  return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share };
}
