import type { Journey } from '../core/journey.ts';
import type { Path } from '../core/path.ts';
import type { LookId } from './looks.ts';

export const FPS = 60;
/** The clip lasts 8 seconds. */
export const FRAME_COUNT = 8 * FPS;

/** Pixels of the exported video. */
export const WIDTH = 3840;
export const HEIGHT = 2160;

/** Everything the video depends on, besides the frame number. */
export interface VideoProject {
  journey: Journey;
  path: Path;
  /** Names in the title. Station names are often too long for it, so the user can change them. */
  from: string;
  to: string;
  look: LookId;
}
