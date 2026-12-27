import { BufferTarget, CanvasSource, canEncodeVideo, Mp4OutputFormat, Output } from 'mediabunny';

// Steps through the frames and encodes them, without knowing what they show. The settings were tested in
// experiments/export-4k.

const CODEC = 'avc';
const ENCODING = {
  bitrate: 60_000_000,
  latencyMode: 'quality',
  hardwareAcceleration: 'prefer-hardware',
} as const;
const SECONDS_BETWEEN_KEYFRAMES = 2;

interface VideoSize {
  width: number;
  height: number;
  fps: number;
}

interface ExportOptions {
  /** Never read its pixels: Chrome would move it to the CPU, which is slower and changes the colours in the file. */
  canvas: HTMLCanvasElement;
  /** Draws one frame on the canvas, and resolves once it is complete. */
  draw: (frame: number) => Promise<void>;
  frameCount: number;
  fps: number;
  onProgress: (framesDone: number) => void;
  signal: AbortSignal;
}

export function canExportVideo({ width, height, fps }: VideoSize): Promise<boolean> {
  return canEncodeVideo(CODEC, { ...ENCODING, width, height, frameRate: fps });
}

/** Makes an MP4 file, held in memory. Rejects with the reason of the signal when it is aborted. */
export async function exportVideo(options: ExportOptions): Promise<Blob> {
  const { canvas, draw, frameCount, fps, onProgress, signal } = options;
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const video = new CanvasSource(canvas, { ...ENCODING, codec: CODEC, keyFrameInterval: SECONDS_BETWEEN_KEYFRAMES });
  output.addVideoTrack(video, { frameRate: fps });

  try {
    await output.start();
    for (let frame = 0; frame < frameCount; frame++) {
      signal.throwIfAborted();
      await draw(frame);
      signal.throwIfAborted();
      await video.add(frame / fps, 1 / fps);
      onProgress(frame + 1);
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
