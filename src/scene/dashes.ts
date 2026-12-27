import { ease } from './easing.ts';

// The dashes of an indicative line. Their gaps stay at fixed places on the ground, counted from the departure, so that
// nothing slides along the line when the camera moves. Seen from closer they are further apart: new gaps then open in
// the middle of the dashes, and close again as the camera pulls back.

/** Pixels from one gap to the next in the final view, where no gap is about to open. */
const SPACING = 34;
/** Pixels without line, before the round ends of the dashes take their part. */
const GAP = 22;
/** A new gap starts to open when the line is enlarged by this many zoom levels, and is fully open at the next whole one. */
const OPENING = 0.65;

export interface Dashes {
  /** For `setLineDash`, in pixels. */
  pattern: number[];
  /** For `lineDashOffset`. */
  offset: number;
}

/**
 * For a line drawn from the departure, in a view `closer` zoom levels closer than the final one.
 * @param length pixels of the whole line in the final view
 */
export function dashesAt(length: number, closer: number): Dashes {
  // A whole number of dashes: the line starts and ends in the middle of a gap, under the dots of the stops.
  const count = Math.max(1, Math.round(length / SPACING));
  const level = Math.floor(closer);
  const spacing = ((length / count) * 2 ** closer) / 2 ** level;
  const opening = GAP * ease(closer - level, OPENING, 1);
  const dash = Math.max(0, (spacing - GAP - opening) / 2);
  return { pattern: [dash, opening, dash, GAP], offset: -GAP / 2 };
}
