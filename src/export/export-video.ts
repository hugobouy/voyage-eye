import { BufferTarget, CanvasSource, canEncodeVideo, Mp4OutputFormat, Output } from 'mediabunny';

// Steps through the frames and encodes them, without knowing what they show. The settings were tested in
// experiments/export-4k.

const CODEC = 'avc';
const ENCODING = {
  latencyMode: 'quality',
  hardwareAcceleration: 'prefer-hardware',
} as const;
const SECONDS_BETWEEN_KEYFRAMES = 2;

interface VideoFormat {
  width: number;
  height: number;
  fps: number;
}

/** Bits per second for 3840×2160 at 60 frames per second, within what YouTube recommends (docs/in-depth/assessment.md). */
const MOST_BITS = 60_000_000;

/**
 * As many bits for each pixel at every size. Half the frames need two thirds of the bits rather than half: neighbours
 * are further apart, so they differ more, and there are as many keyframes, which cost the most.
 */
export const bitrateFor = ({ width, height, fps }: VideoFormat): number =>
  Math.round(MOST_BITS * ((width * height) / (3840 * 2160)) * (fps > 30 ? 1 : 2 / 3));

interface ExportOptions {
  /** Never read its pixels: Chrome would move it to the CPU, which is slower and changes the colours in the file. */
  canvas: HTMLCanvasElement;
  /** Draws one frame on the canvas, and resolves once it is complete. */
  draw: (frame: number) => Promise<void>;
  /** The numbers to give to `draw`, one for each frame of the file. */
  frames: number[];
  fps: number;
  onProgress: (framesDone: number) => void;
  signal: AbortSignal;
}

export function canExportVideo(format: VideoFormat): Promise<boolean> {
  const { width, height, fps } = format;
  return canEncodeVideo(CODEC, { ...ENCODING, bitrate: bitrateFor(format), width, height, frameRate: fps });
}

/** Makes an MP4 file, held in memory. Rejects with the reason of the signal when it is aborted. */
export async function exportVideo(options: ExportOptions): Promise<Blob> {
  const { canvas, draw, frames, fps, onProgress, signal } = options;
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const video = new CanvasSource(canvas, {
    ...ENCODING,
    codec: CODEC,
    bitrate: bitrateFor({ width: canvas.width, height: canvas.height, fps }),
    keyFrameInterval: SECONDS_BETWEEN_KEYFRAMES,
  });
  output.addVideoTrack(video, { frameRate: fps });

  try {
    await output.start();
    for (const [index, frame] of frames.entries()) {
      signal.throwIfAborted();
      await draw(frame);
      signal.throwIfAborted();
      await video.add(index / fps, 1 / fps);
      onProgress(index + 1);
    }
    await output.finalize();
    signal.throwIfAborted();
  } catch (error) {
    // Releases the encoder.
    if (output.state !== 'finalized') await output.cancel();
    throw error;
  }
  if (!target.buffer) throw new Error('The encoder gave no file');
  return new Blob([target.buffer], { type: 'video/mp4' });
}
