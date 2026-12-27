import type { SavedJourney } from '../core/api.ts';
import type { Journey } from '../core/journey.ts';
import type { Path } from '../core/path.ts';
import { lerp } from './easing.ts';
import { type Point, toWorld } from './mercator.ts';

export interface Route {
  /** World positions. */
  points: Point[];
  /** Metres from the departure to each point. */
  metres: number[];
  distance: number;
}

export function createRoute({ line, distance }: Path): Route {
  const points = line.map(toWorld);
  // Lengths on the map grow towards the poles: the cosine brings them back in proportion.
  const lengths = points.map((point, index) => {
    const previous = points[index - 1];
    const lat = line[index]?.[1] ?? 0;
    return previous ? Math.hypot(point.x - previous.x, point.y - previous.y) * Math.cos((lat * Math.PI) / 180) : 0;
  });
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let sum = 0;
  const metres = lengths.map((length) => {
    sum += length;
    // The total is the one of the path, so that the counter ends on the distance shown elsewhere.
    return total > 0 ? (sum / total) * distance : 0;
  });
  return { points, metres, distance };
}

/** In world widths. Unlike metres, they become pixels with one scale for the whole view. */
export const lengthOf = ({ points }: Route): number =>
  points
    .slice(1)
    .reduce((sum, b, i) => sum + Math.hypot(b.x - (points[i] as Point).x, b.y - (points[i] as Point).y), 0);

/** The part of the route travelled after some metres. Its last point is where the traveller is. */
export function travelled({ points, metres }: Route, distance: number): Point[] {
  const next = firstAfter(metres, distance);
  return [...points.slice(0, next), positionBefore(points, metres, next, distance)];
}

export function positionAt({ points, metres }: Route, distance: number): Point {
  return positionBefore(points, metres, firstAfter(metres, distance), distance);
}

/** Index of the first point after this distance, or the number of points at the end. */
function firstAfter(metres: number[], distance: number): number {
  let low = 0;
  let high = metres.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((metres[middle] as number) > distance) high = middle;
    else low = middle + 1;
  }
  return low;
}

function positionBefore(points: Point[], metres: number[], next: number, distance: number): Point {
  const a = points[Math.max(next - 1, 0)] as Point;
  const b = points[next];
  if (!b || next === 0) return a;
  const start = metres[next - 1] as number;
  const t = (distance - start) / ((metres[next] as number) - start);
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

/** Where the train calls, as an index in `path.line` for each call. `passes` also has the via points between them. */
export function callIndexes(journey: Journey | SavedJourney, path: Path): number[] {
  const via = 'via' in journey ? journey.via : [];
  if (path.passes.length !== journey.calls.length + via.length) {
    throw new RangeError('The path does not have the same calls and via points as the journey');
  }
  return journey.calls.map((_, call) => {
    const viaBefore = via.filter(({ afterCall }) => afterCall < call).length;
    return path.passes[call + viaBefore] as number;
  });
}
