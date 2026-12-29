import type { JourneyId } from './journeys.ts';

// What is shown when. All times are in seconds.

/** How long a shot takes to grow over the one before, from the place the eye is following. */
export const REVEAL = 0.8;

export type Shot =
  | { kind: 'opening' | 'app' | 'end'; start: number }
  /** `from` is where the video of the journey starts. It then plays at its own speed. */
  | { kind: 'journey'; start: number; journey: JourneyId; from: number };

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
  end: 29.6,
  shots: [
    { kind: 'opening', start: 0 },
    { kind: 'app', start: 2.6 },
    { kind: 'journey', journey: 'france', start: 6.4, from: 0.4 },
    { kind: 'journey', journey: 'spain', start: 12.4, from: 2.2 },
    { kind: 'journey', journey: 'italy', start: 14.7, from: 2.2 },
    { kind: 'journey', journey: 'britain', start: 17, from: 2.2 },
    { kind: 'journey', journey: 'sardinia', start: 19.7, from: 0.8 },
    { kind: 'end', start: 25.9 },
  ],
  captions: [
    { lines: ['Turn it into', 'a map video'], start: 7.4, end: 12 },
    { lines: ['Choose one', 'of five looks'], start: 13, end: 16.8 },
    { lines: ['British trains too,', 'entered by hand'], start: 17.6, end: 20 },
    { lines: ['Trains, ferries and', 'buses in one video'], start: 20.5, end: 25.6 },
  ],
};

/** For the README. It ends as it starts: the first journey grows over the last one, and is then where the file begins. */
const CLIP_SECONDS = 7.5;
export const CLIP: Film = {
  start: REVEAL,
  end: REVEAL + CLIP_SECONDS,
  shots: [
    { kind: 'journey', journey: 'france', start: 0, from: 2 },
    { kind: 'journey', journey: 'britain', start: 2.5, from: 2.4 },
    { kind: 'journey', journey: 'sardinia', start: 5, from: 2.6 },
    { kind: 'journey', journey: 'france', start: CLIP_SECONDS, from: 2 },
  ],
  captions: [],
};
