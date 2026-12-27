import { ease, lerp } from './easing.ts';
import {
  type Box,
  boundsOf,
  centreOf,
  type Point,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  type View,
  viewWith,
  zoomToFit,
} from './mercator.ts';
import { FPS } from './project.ts';
import { positionAt, type Route } from './route.ts';
import { metresAt } from './timeline.ts';

/** The whole route ends up in this part of the screen, to the right of the texts. */
export const ACTION_AREA: Box = {
  left: 0.42 * SCENE_WIDTH,
  top: 0.1 * SCENE_HEIGHT,
  right: 0.94 * SCENE_WIDTH,
  bottom: 0.88 * SCENE_HEIGHT,
};

/** Seconds. */
const PULL_BACK = { start: 0.2, end: 6 };
/** How much closer the camera is at the start, in zoom levels: this is six times closer. */
const CLOSER = 2.6;
/** Closer than this, the map has too little to show. */
const MAX_START_ZOOM = 13;
const MAX_FINAL_ZOOM = 12;
/** The camera follows the average position of the train, this many frames before and after. */
const SMOOTHING = 0.6 * FPS;

/** Shows the whole route. No frame is further out. */
export function finalView({ points }: Route): View {
  const bounds = boundsOf(points);
  return viewWith(centreOf(bounds), centreOf(ACTION_AREA), zoomToFit(bounds, ACTION_AREA, MAX_FINAL_ZOOM));
}

export function viewAt(route: Route, frame: number): View {
  const { zoom: finalZoom } = finalView(route);
  const startZoom = Math.max(Math.min(finalZoom + CLOSER, MAX_START_ZOOM), finalZoom);
  const zoom = lerp(startZoom, finalZoom, ease(frame / FPS, PULL_BACK.start, PULL_BACK.end));

  // From the train to the middle of the route, in step with the scale. This also keeps the followed position inside
  // the action area at every zoom: its distance to the middle, on screen, is never more than in the final view.
  const startRatio = 2 ** (finalZoom - startZoom);
  const ratio = 2 ** (finalZoom - zoom);
  const share = startRatio < 1 ? (ratio - startRatio) / (1 - startRatio) : 1;

  const train = followedPosition(route, frame);
  const middle = centreOf(boundsOf(route.points));
  const focus = { x: lerp(train.x, middle.x, share), y: lerp(train.y, middle.y, share) };
  return viewWith(focus, centreOf(ACTION_AREA), zoom);
}

/** An average over time, so that the camera ignores curves and turns round gently where the train reverses. */
function followedPosition(route: Route, frame: number): Point {
  const sum = { x: 0, y: 0 };
  let weights = 0;
  for (let offset = -SMOOTHING; offset <= SMOOTHING; offset++) {
    const weight = 1 + Math.cos((Math.PI * offset) / SMOOTHING);
    const { x, y } = positionAt(route, metresAt(route.distance, frame + offset));
    sum.x += x * weight;
    sum.y += y * weight;
    weights += weight;
  }
  return { x: sum.x / weights, y: sum.y / weights };
}
