import { ease, lerp } from './easing.ts';
import {
  type Box,
  centreOf,
  type Point,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  scaleAt,
  type View,
  viewWith,
  zoomToFit,
} from './mercator.ts';
import { FPS } from './project.ts';
import type { Span } from './timeline.ts';
import { momentAt, type Trip } from './trip.ts';

/** The whole route ends up in this part of the screen, to the right of the texts. */
export const ACTION_AREA: Box = {
  left: 0.42 * SCENE_WIDTH,
  top: 0.1 * SCENE_HEIGHT,
  right: 0.94 * SCENE_WIDTH,
  bottom: 0.88 * SCENE_HEIGHT,
};

/** Seconds from the start of the video, and before its end. */
const PULL_BACK = { start: 0.2, beforeEnd: 2 };
/** How much closer the camera is at the start, in zoom levels: this is six times closer. */
const CLOSER = 2.6;
/**
 * Pixels per second of the final view, on average. A journey that crosses the map many times is faster, and following it
 * from close would be dizzying: the camera then starts further out. One leg alone is only that fast in a short
 * video, on a long route.
 */
const FASTEST = 240;
/** Closer than this, the map has too little to show. */
const MAX_START_ZOOM = 13;
const MAX_FINAL_ZOOM = 12;
/** The camera follows the average position of the train, this many frames before and after. */
const SMOOTHING = 0.6 * FPS;

/** Shows the whole route. No frame is further out. */
export function finalView({ bounds }: Trip): View {
  return viewWith(centreOf(bounds), centreOf(ACTION_AREA), zoomToFit(bounds, ACTION_AREA, MAX_FINAL_ZOOM));
}

export function viewAt(trip: Trip, frame: number): View {
  const { zoom: finalZoom } = finalView(trip);
  // A short video starts further out as well: the map then passes about as fast as in one of normal length.
  const tooFast = Math.max(1, speedOf(trip, finalZoom) / FASTEST, 1 / trip.relativeLength);
  const closer = CLOSER - Math.log2(tooFast);
  const startZoom = Math.max(Math.min(finalZoom + closer, MAX_START_ZOOM), finalZoom);
  const zoom = lerp(startZoom, finalZoom, ease(frame / FPS, PULL_BACK.start, trip.seconds - PULL_BACK.beforeEnd));

  // From the train to the middle of the route, in step with the scale. This also keeps the followed position inside
  // the action area at every zoom: its distance to the middle, on screen, is never more than in the final view.
  const startRatio = 2 ** (finalZoom - startZoom);
  const ratio = 2 ** (finalZoom - zoom);
  const share = startRatio < 1 ? (ratio - startRatio) / (1 - startRatio) : 1;

  const train = followedPosition(trip, frame);
  const middle = centreOf(trip.bounds);
  const focus = { x: lerp(train.x, middle.x, share), y: lerp(train.y, middle.y, share) };
  return viewWith(focus, centreOf(ACTION_AREA), zoom);
}

/** In pixels per second: the average of all legs, from the start of each straight to its end, or the fastest crossing. */
function speedOf({ routes, spans }: Trip, zoom: number): number {
  const between = (from: Point, to: Point) => Math.hypot(to.x - from.x, to.y - from.y) * scaleAt(zoom);
  const lengths = routes.map(({ points }) => between(points[0] as Point, points.at(-1) as Point));
  const seconds = (spans.at(-1) as Span).end - (spans[0] as Span).start;
  const average = lengths.reduce((sum, length) => sum + length, 0) / seconds;

  const crossings = routes.slice(1).map(({ points }, leg) => {
    const length = between(routes[leg]?.points.at(-1) as Point, points[0] as Point);
    const pause = (spans[leg + 1] as Span).start - (spans[leg] as Span).end;
    // The camera takes longer than the traveller, because it follows an average over time.
    return length / (pause + SMOOTHING / FPS);
  });
  return Math.max(average, ...crossings);
}

/** An average over time, so that the camera ignores curves and turns round gently where the train reverses. */
function followedPosition(trip: Trip, frame: number): Point {
  const sum = { x: 0, y: 0 };
  let weights = 0;
  for (let offset = -SMOOTHING; offset <= SMOOTHING; offset++) {
    const weight = 1 + Math.cos((Math.PI * offset) / SMOOTHING);
    const { x, y } = momentAt(trip, frame + offset).position;
    sum.x += x * weight;
    sum.y += y * weight;
    weights += weight;
  }
  return { x: sum.x / weights, y: sum.y / weights };
}
