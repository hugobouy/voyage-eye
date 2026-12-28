import type { SavedLeg } from '../core/api.ts';
import type { Leg } from '../core/journey.ts';
import type { Path } from '../core/path.ts';
import type { LookId } from './looks.ts';

export const FPS = 60;
/** The clip lasts 8 seconds. */
export const FRAME_COUNT = 8 * FPS;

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
  /** In travel order. Never empty. Only the first one is drawn for now. */
  legs: VideoLeg[];
  /** Names in the title. Station names are often too long for it, so the user can change them. */
  from: string;
  to: string;
  look: LookId;
}
