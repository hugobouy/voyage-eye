import type { SavedJourney } from '../core/api.ts';
import { type Point, toWorld } from '../core/mercator.ts';

// Where to draw the small picture of a journey in the list, from the sketches saved with its legs.

/** Has the proportions of the video. */
export const PICTURE = { width: 320, height: 180 };
/** Kept free around the route. */
const MARGIN = 28;

export interface SketchedLeg {
  id: string;
  /** For the `points` of an SVG polyline. */
  points: string;
  /** "unknown" when the route was not found yet: the line then only joins the stops. */
  kind: 'solid' | 'dashed' | 'unknown';
}

/** The lines of all legs, as large as the picture allows and in the middle of it, with north at the top as on the maps. */
export function sketchLegs({ legs }: SavedJourney): SketchedLeg[] {
  const lines = legs.map(({ calls, sketch }) =>
    (sketch?.line ?? calls.map(({ station }) => station.position)).map(toWorld),
  );
  const toPicture = fitInPicture(lines.flat());
  return legs.map(({ id, sketch }, index) => ({
    id,
    points: (lines[index] ?? []).map(toPicture).join(' '),
    kind: !sketch ? 'unknown' : sketch.isIndicative ? 'dashed' : 'solid',
  }));
}

function fitInPicture(points: Point[]): (point: Point) => string {
  const [left, right] = rangeOf(points.map(({ x }) => x));
  const [top, bottom] = rangeOf(points.map(({ y }) => y));
  const { width, height } = PICTURE;
  const scale = Math.min((width - 2 * MARGIN) / (right - left), (height - 2 * MARGIN) / (bottom - top));
  // All points can be at the same place, and there is then nothing to enlarge.
  const used = Number.isFinite(scale) ? scale : 0;
  return ({ x, y }) => {
    const across = width / 2 + (x - (left + right) / 2) * used;
    const down = height / 2 + (y - (top + bottom) / 2) * used;
    return `${across.toFixed(1)},${down.toFixed(1)}`;
  };
}

const rangeOf = (values: number[]): [number, number] => [Math.min(...values), Math.max(...values)];
