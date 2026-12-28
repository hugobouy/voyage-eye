import { distance as distanceBetween } from '../core/distance.ts';
import type { LngLat } from '../core/journey.ts';
import type { Path } from '../core/path.ts';
import type { VideoLength } from '../core/video.ts';
import { ease, lerp } from './easing.ts';
import { type Box, boundsOf, type Point } from './mercator.ts';
import { FPS, secondsFor } from './project.ts';
import { createRoute, positionAt, type Route } from './route.ts';
import { metresAt, type Span, shareTime } from './timeline.ts';

/** The whole movement of the video: the legs, and the crossings from each to the next. */
export interface Trip {
  /** One for each leg. */
  routes: Route[];
  /** When each leg is travelled. */
  spans: Span[];
  /** Around all legs. */
  bounds: Box;
  /** Metres of all legs, without the crossings: how the traveller got across is not known. */
  distance: number;
  /** Whether the length of a leg is not known exactly. */
  isIndicative: boolean;
  /** How long the video lasts. */
  seconds: number;
  /** The same as a share of the normal length. */
  relativeLength: number;
}

export interface Moment {
  /** During a crossing, still the leg just finished. */
  leg: number;
  /** Travelled on that leg. */
  legMetres: number;
  /** Travelled in all. */
  metres: number;
  position: Point;
}

/** `paths` has one path for each leg, in travel order. */
export function createTrip(paths: Path[], length: VideoLength = 'normal'): Trip {
  const routes = paths.map(createRoute);
  const crossings = paths.slice(1).map(({ line }, leg) => {
    const from = paths[leg]?.line.at(-1) as LngLat;
    return distanceBetween(from, line[0] as LngLat);
  });
  const seconds = secondsFor(paths.length, length);
  const distances = paths.map(({ distance }) => distance);
  return {
    routes,
    spans: shareTime(distances, crossings, seconds),
    bounds: boundsOf(routes.flatMap(({ points }) => points)),
    distance: distances.reduce((sum, distance) => sum + distance, 0),
    isIndicative: paths.some(({ isIndicative }) => isIndicative),
    seconds,
    relativeLength: seconds / secondsFor(paths.length, 'normal'),
  };
}

/** Where the traveller is on a frame. Also before the first and after the last. */
export function momentAt({ routes, spans }: Trip, frame: number): Moment {
  const seconds = frame / FPS;
  const started = spans.findLastIndex(({ start }) => seconds >= start);
  const leg = Math.max(started, 0);
  const route = routes[leg] as Route;
  const span = spans[leg] as Span;
  const legMetres = metresAt(route.distance, span, frame);
  const metres = routes.slice(0, leg).reduce((sum, { distance }) => sum + distance, 0) + legMetres;

  const next = routes[leg + 1]?.points[0];
  if (!next || seconds <= span.end) return { leg, legMetres, metres, position: positionAt(route, legMetres) };
  const end = route.points.at(-1) as Point;
  const t = ease(seconds, span.end, (spans[leg + 1] as Span).start);
  return { leg, legMetres, metres, position: { x: lerp(end.x, next.x, t), y: lerp(end.y, next.y, t) } };
}
