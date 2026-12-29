import type { JourneyId } from './journeys.ts';

// What is shown when. All times are in seconds.

/** How long a shot takes to grow over the one before, from the place the eye is following. */
export const REVEAL = 0.8;

/** A journey is always shown from its departure to its arrival, at its own speed, then for a moment as a whole. */
export type Shot =
  { kind: 'opening' | 'app' | 'end'; start: number } | { kind: 'journey'; start: number; journey: JourneyId };

export interface Caption {
  lines: string[];
  start: number;
  end: number;
}

export interface Film {
  shots: Shot[];
  captions: Caption[];
  start: number;
  end: number;
}

export const TEASER: Film = {
  start: 0,
  end: 41.4,
  shots: [
    { kind: 'opening', start: 0 },
    { kind: 'app', start: 2.6 },
    // Arrives 6.3 seconds after its start, and the next three after 4.3.
    { kind: 'journey', journey: 'france', start: 6.4 },
    { kind: 'journey', journey: 'spain', start: 13.6 },
    { kind: 'journey', journey: 'italy', start: 18.8 },
    { kind: 'journey', journey: 'britain', start: 24 },
    // Arrives after 7.3 seconds.
    { kind: 'journey', journey: 'sardinia', start: 29.2 },
    { kind: 'end', start: 37.5 },
  ],
  captions: [
    { lines: ['Turn it into', 'a map video'], start: 7.8, end: 12.6 },
    { lines: ['Choose one', 'of five looks'], start: 14.6, end: 23 },
    { lines: ['British trains too,', 'entered by hand'], start: 25, end: 28.8 },
    { lines: ['Trains, ferries', 'and buses'], start: 30.2, end: 36.6 },
  ],
};

/**
 * For the README: one journey, which then grows over itself. The clip starts once it fills the picture and ends just before that
 * moment comes again, so it repeats without a jump.
 */
const CLIP_SECONDS = 7.4;
export const CLIP: Film = {
  start: REVEAL,
  end: REVEAL + CLIP_SECONDS,
  shots: [
    { kind: 'journey', journey: 'france', start: 0 },
    { kind: 'journey', journey: 'france', start: CLIP_SECONDS },
  ],
  captions: [],
};
