import { VIDEO_FPS, VIDEO_SIZES, type VideoFps, type VideoOptions, type VideoSize } from '../core/video.ts';

// What the exported file is like, and what to propose when the browser cannot encode it.

export interface ExportChoice {
  size: VideoSize;
  fps: VideoFps;
}

export type ExportSupport = { isSupported: true } | { isSupported: false; alternative?: ExportChoice };

export const exportChoiceOf = ({ size, fps }: VideoOptions): ExportChoice => ({
  size: size ?? VIDEO_SIZES[0],
  fps: fps ?? VIDEO_FPS[0],
});

/** Easier ones to encode, the closest first: smaller at the same speed, then slower. */
function easierThan({ size, fps }: ExportChoice): ExportChoice[] {
  const sizes = VIDEO_SIZES.slice(VIDEO_SIZES.indexOf(size));
  const speeds = VIDEO_FPS.slice(VIDEO_FPS.indexOf(fps));
  return speeds.flatMap((fps) => sizes.map((size) => ({ size, fps }))).slice(1);
}

export async function checkSupport(
  choice: ExportChoice,
  canExport: (choice: ExportChoice) => Promise<boolean>,
): Promise<ExportSupport> {
  if (await canExport(choice)) return { isSupported: true };
  for (const alternative of easierThan(choice)) {
    if (await canExport(alternative)) return { isSupported: false, alternative };
  }
  return { isSupported: false };
}
