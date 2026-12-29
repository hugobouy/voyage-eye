import { createHash } from 'node:crypto';
import type { LegSketch, SavedLeg } from '../core/api.ts';
import type { LngLat } from '../core/journey.ts';
import { type Point, toWorld } from '../core/mercator.ts';
import type { Path } from '../core/path.ts';
import { changeLeg } from './legs.ts';

// The small copy of its route that a leg keeps for the list of journeys. The route itself is not saved.

export const MAX_POINTS = 60;
/** Five decimals are about 1 m. */
const DECIMALS = 5;
/** About 1 m too, in parts of the world: smaller bends would disappear when rounding. */
const SMALLEST_BEND = 2.5e-8;

export function sketchOf(leg: SavedLeg, { line, distance, isIndicative }: Path): LegSketch {
  return {
    madeFor: routeKey(leg),
    line: simplify(line, MAX_POINTS).map(([lng, lat]) => [round(lng), round(lat)]),
    distance,
    ...(isIndicative && { isIndicative }),
  };
}

/**
 * The legs with this sketch. Undefined when there is nothing to save: the leg is gone, now goes another way, or has the
 * same sketch already.
 */
export function setSketch(legs: SavedLeg[], legId: string, sketch: LegSketch): SavedLeg[] | undefined {
  const leg = legs.find(({ id }) => id === legId);
  if (!leg || routeKey(leg) !== sketch.madeFor) return undefined;
  if (JSON.stringify(leg.sketch) === JSON.stringify(sketch)) return undefined;
  return changeLeg(legs, legId, (current) => ({ ...current, sketch }));
}

/** Leaves out a sketch made for other stations or via points. */
export function withoutOldSketch(leg: SavedLeg): SavedLeg {
  if (!leg.sketch || leg.sketch.madeFor === routeKey(leg)) return leg;
  const { sketch: _, ...others } = leg;
  return others;
}

/** The same for two legs only if their routes are calculated from the same points. Short, because it is saved. */
function routeKey({ mode, calls, via }: SavedLeg): string {
  const stations = calls.map(({ station: { id, position } }) => [id, ...position]);
  const points = via.map(({ position, afterCall }) => [afterCall, ...position]);
  return createHash('sha256')
    .update(JSON.stringify([mode, stations, points]))
    .digest('base64url')
    .slice(0, 16);
}

/**
 * At most `maxPoints` points of a line, both ends included, chosen to keep its shape on a map (Douglas-Peucker): starts
 * with a straight line, then adds the point farthest from what is drawn, again and again.
 */
export function simplify(line: LngLat[], maxPoints: number): LngLat[] {
  if (line.length < 2) return line;
  const points = line.map(toWorld);
  const parts = [farthestBetween(points, 0, points.length - 1)];
  while (parts.length < maxPoints - 1) {
    const widest = parts.reduce((a, b) => (b.offset > a.offset ? b : a));
    if (widest.offset < SMALLEST_BEND) break;
    const { start, index, end } = widest;
    parts.splice(parts.indexOf(widest), 1, farthestBetween(points, start, index), farthestBetween(points, index, end));
  }
  return [0, ...parts.map(({ end }) => end)].map((index) => line[index] as LngLat);
}

/** Between two points of the line, the one farthest from the straight line that joins them. */
function farthestBetween(points: Point[], start: number, end: number) {
  let farthest = { start, index: start, end, offset: 0 };
  for (let index = start + 1; index < end; index += 1) {
    const offset = offsetFrom(points[index] as Point, points[start] as Point, points[end] as Point);
    if (offset > farthest.offset) farthest = { start, index, end, offset };
  }
  return farthest;
}

/** From a point to the nearest place between `a` and `b`, which can be one of them: a train may go beyond and back. */
function offsetFrom({ x, y }: Point, a: Point, b: Point): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const squared = dx * dx + dy * dy;
  const along = squared === 0 ? 0 : Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / squared));
  return Math.hypot(x - a.x - along * dx, y - a.y - along * dy);
}

const round = (degrees: number): number => Number(degrees.toFixed(DECIMALS));
