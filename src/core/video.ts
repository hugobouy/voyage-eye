import type { SavedLeg } from './api.ts';

// What the user chose for the video of a journey, and is saved with it.

export const VIDEO_LENGTHS = ['short', 'normal', 'long'] as const;
/** What can be hidden. The credit of the map cannot: its licence requires it. */
export const VIDEO_TEXTS = ['date', 'train', 'distance', 'made-with'] as const;
/** Pixels of the exported video. */
export const VIDEO_SIZES = ['3840x2160', '2560x1440', '1920x1080'] as const;
export const VIDEO_FPS = [60, 30] as const;
export type VideoSize = (typeof VIDEO_SIZES)[number];
export type VideoFps = (typeof VIDEO_FPS)[number];

/** Longest name in the title. */
export const MAX_VIDEO_NAME = 60;

export type VideoLength = (typeof VIDEO_LENGTHS)[number];
export type VideoText = (typeof VIDEO_TEXTS)[number];

/** Everything is optional: what is missing has its default value. */
export interface VideoOptions {
  /** Names in the title. Missing as long as they are those of the stations. */
  from?: VideoName;
  to?: VideoName;
  /** Ids given by `scene`. The server does not know them, so one can be saved that no longer exists. */
  look?: string;
  routeColour?: string;
  length?: VideoLength;
  hiddenTexts?: VideoText[];
  size?: VideoSize;
  fps?: VideoFps;
}

export interface VideoName {
  name: string;
  /** The station it was written for. When the journey starts or ends elsewhere, the name no longer means anything. */
  stationId: string;
}

export function pixelsOf(size: VideoSize): { width: number; height: number } {
  const [width, height] = size.split('x').map(Number) as [number, number];
  return { width, height };
}

/** Without the names written for a station where the journey no longer starts or ends. */
export function withoutOldNames({ from, to, ...others }: VideoOptions, legs: SavedLeg[]): VideoOptions {
  const start = legs.at(0)?.calls.at(0)?.station.id;
  const end = legs.at(-1)?.calls.at(-1)?.station.id;
  return {
    ...others,
    ...(from && from.stationId === start && { from }),
    ...(to && to.stationId === end && { to }),
  };
}
