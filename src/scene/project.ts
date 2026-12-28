import type { SavedLeg } from '../core/api.ts';
import type { TextFormat } from '../core/format.ts';
import type { Leg } from '../core/journey.ts';
import type { Path } from '../core/path.ts';
import type { LookId } from './looks.ts';

/** The scene always counts this many frames per second, whatever the speed of the exported file. */
export const FPS = 60;
/** How long the video lasts: more for each leg after the first. */
const SECONDS = { oneLeg: 8, otherLeg: 2, most: 16 };

export const secondsFor = (legCount: number): number =>
  Math.min(SECONDS.oneLeg + SECONDS.otherLeg * (legCount - 1), SECONDS.most);

export const frameCountOf = ({ legs }: Pick<VideoProject, 'legs'>): number => secondsFor(legs.length) * FPS;

/**
 * The frames of the scene to draw for a file with fewer frames per second: every second one for 30, so the movement and
 * the length are the same. `fps` must divide 60.
 */
export const framesFor = (project: Pick<VideoProject, 'legs'>, fps: number): number[] =>
  Array.from({ length: Math.ceil((frameCountOf(project) * fps) / FPS) }, (_, index) => (index * FPS) / fps);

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
  /** How its dates and distances are written. The scene must not read the settings itself. */
  format: TextFormat;
}
