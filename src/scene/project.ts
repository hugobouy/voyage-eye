import type { SavedLeg } from '../core/api.ts';
import type { Leg } from '../core/journey.ts';
import type { Path } from '../core/path.ts';
import type { VideoLength, VideoText } from '../core/video.ts';
import type { LookId, RouteColourId } from './looks.ts';

export const FPS = 60;
/** How long a video of normal length lasts: more for each leg after the first. */
const SECONDS = { oneLeg: 8, otherLeg: 2, most: 16 };
/** Of the normal length. Each gives a whole number of frames, also at 30 per second. */
const LENGTHS: Record<VideoLength, number> = { short: 0.75, normal: 1, long: 1.5 };

export const secondsFor = (legCount: number, length: VideoLength): number =>
  LENGTHS[length] * Math.min(SECONDS.oneLeg + SECONDS.otherLeg * (legCount - 1), SECONDS.most);

export const frameCountOf = ({ legs, length }: Pick<VideoProject, 'legs' | 'length'>): number =>
  secondsFor(legs.length, length) * FPS;

/** Pixels of the exported video. */
export const WIDTH = 3840;
export const HEIGHT = 2160;

/** A leg with its own path. A saved leg brings its via points, which its path also passes. */
export interface VideoLeg {
  leg: Leg | SavedLeg;
  path: Path;
}

/** Everything the video depends on, besides the frame number. */
export interface VideoProject {
  /** In travel order. Never empty. */
  legs: VideoLeg[];
  /** Names in the title. Station names are often too long for it, so the user can change them. */
  from: string;
  to: string;
  look: LookId;
  /** Missing for the colour of the look. */
  routeColour?: RouteColourId;
  length: VideoLength;
  hiddenTexts: VideoText[];
}
