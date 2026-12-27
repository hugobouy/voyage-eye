import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  CanvasSource,
  EncodedPacketSink,
  Input,
  Mp4OutputFormat,
  Output,
} from 'mediabunny';
import { createScene, FPS, type FrameTimes, HEIGHT, WIDTH } from './scene.ts';

const BITRATE = 60_000_000;

function element<T extends HTMLElement>(id: string) {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}

const canvas = element<HTMLCanvasElement>('frame');
const report = element('report');

const percentile = (values: number[], p: number) =>
  Number(
    [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * p))]?.toFixed(1) ?? 0,
  );
const summary = (values: number[]) => ({
  median: percentile(values, 0.5),
  p95: percentile(values, 0.95),
  max: percentile(values, 1),
});

async function exportVideo(seconds: number) {
  const { draw, remove } = await createScene(canvas);
  const frameCount = seconds * FPS;
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  let encoder: VideoEncoderConfig | undefined;
  const video = new CanvasSource(canvas, {
    codec: 'avc',
    bitrate: BITRATE,
    keyFrameInterval: 2,
    latencyMode: 'quality',
    hardwareAcceleration: 'prefer-hardware',
    onEncoderConfig: (config) => {
      encoder = config;
    },
  });
  output.addVideoTrack(video, { frameRate: FPS });
  await output.start();

  const times: (FrameTimes & { encode: number })[] = [];
  const start = performance.now();
  for (let frame = 0; frame < frameCount; frame++) {
    const drawing = await draw(frame, frameCount);
    const before = performance.now();
    await video.add(frame / FPS, 1 / FPS);
    times.push({ ...drawing, encode: performance.now() - before });
    if (frame % 30 === 0) report.textContent = `Frame ${frame} of ${frameCount}`;
  }
  await output.finalize();
  const elapsed = (performance.now() - start) / 1000;
  remove();
  if (!target.buffer) throw new Error('No output');

  const file = new Blob([target.buffer], { type: 'video/mp4' });
  const saved = await fetch('/save/export-4k.mp4', { method: 'PUT', body: file });
  if (!saved.ok) throw new Error(`Could not save the file: HTTP ${saved.status}`);
  return {
    size: `${WIDTH}×${HEIGHT}`,
    frames: frameCount,
    seconds: Number(elapsed.toFixed(1)),
    framesPerSecond: Number((frameCount / elapsed).toFixed(1)),
    milliseconds: {
      map: summary(times.map((t) => t.map)),
      settle: summary(times.map((t) => t.settle)),
      overlay: summary(times.map((t) => t.overlay)),
      encode: summary(times.map((t) => t.encode)),
    },
    encoder,
    file: await inspect(file),
  };
}

/** Reads the finished file back instead of trusting what was asked of the encoder. */
async function inspect(file: Blob) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error('No video track in the output');
  let packets = 0;
  let largestTimingError = 0;
  for await (const packet of new EncodedPacketSink(track).packets()) {
    // Packets can be stored out of display order, so compare with the nearest frame time.
    const frame = packet.timestamp * FPS;
    largestTimingError = Math.max(largestTimingError, Math.abs(frame - Math.round(frame)) / FPS);
    packets++;
  }
  return {
    megabytes: Number((file.size / 1e6).toFixed(1)),
    megabitsPerSecond: Number(((file.size * 8) / (packets / FPS) / 1e6).toFixed(1)),
    codec: await track.getCodecParameterString(),
    color: await track.getColorSpace(),
    packets,
    largestTimingErrorMs: Number((largestTimingError * 1000).toFixed(3)),
  };
}

/** Draws the same frames with two separate maps, in opposite orders, and compares every pixel. */
async function compareRepeatedFrames() {
  // Chrome moves a canvas from GPU to CPU after some reads, which changes the edges of lines and text.
  // Starting on the CPU keeps both passes comparable.
  const canvas = new OffscreenCanvas(WIDTH, HEIGHT);
  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  if (!context) throw new Error('No 2D canvas');
  const frameCount = 600;
  // Pairs of neighbours, spread over the whole clip.
  const frames = Array.from({ length: 30 }, (_, i) => [i * 20, i * 20 + 1]).flat();
  const hashes = async (order: number[]) => {
    const { draw, remove } = await createScene(canvas);
    const result = new Map<number, string>();
    for (const frame of order) {
      await draw(frame, frameCount);
      const pixels = context.getImageData(0, 0, WIDTH, HEIGHT).data;
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', pixels));
      result.set(frame, digest.join());
      report.textContent = `Checked frame ${frame}`;
    }
    remove();
    return result;
  };
  const forwards = await hashes(frames);
  const backwards = await hashes(frames.toReversed());
  return {
    compared: frames.length,
    distinctFrames: new Set(forwards.values()).size,
    different: frames.filter((frame) => forwards.get(frame) !== backwards.get(frame)),
  };
}

async function run(task: () => Promise<object>) {
  report.textContent = 'Working…';
  try {
    report.textContent = JSON.stringify(await task(), null, 2);
  } catch (error) {
    report.textContent = `Failed: ${error instanceof Error ? error.message : error}`;
    throw error;
  }
}

element('export').onclick = () => run(() => exportVideo(element<HTMLInputElement>('seconds').valueAsNumber));
element('repeat').onclick = () => run(compareRepeatedFrames);
