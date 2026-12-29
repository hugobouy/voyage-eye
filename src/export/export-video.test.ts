import { expect, it, vi } from 'vitest';
import { bitrateFor, canExportVideo, exportVideo } from './export-video.ts';

/** What the encoder is given: the time and the length of each frame, in seconds. */
const added = vi.hoisted((): [number, number][] => []);
/** Which encoders the browser has, and which one was used. */
const encoder = vi.hoisted((): { available: string[]; used?: string } => ({ available: ['prefer-hardware'] }));

vi.mock('mediabunny', () => ({
  canEncodeVideo: async (_: string, { hardwareAcceleration }: { hardwareAcceleration: string }) =>
    encoder.available.includes(hardwareAcceleration),
  BufferTarget: class {
    buffer = new ArrayBuffer(1);
  },
  Mp4OutputFormat: class {},
  Output: class {
    addVideoTrack() {}
    async start() {}
    async finalize() {}
  },
  CanvasSource: class {
    constructor(_: unknown, { hardwareAcceleration }: { hardwareAcceleration: string }) {
      encoder.used = hardwareAcceleration;
    }
    async add(time: number, duration: number) {
      added.push([time, duration]);
    }
  },
}));

it('gives fewer bits to fewer pixels and frames', () => {
  const megabits = (width: number, height: number, fps: number) => bitrateFor({ width, height, fps }) / 1_000_000;
  expect(megabits(3840, 2160, 60)).toBe(60);
  expect(megabits(1920, 1080, 60)).toBe(15);
  expect(megabits(3840, 2160, 30)).toBe(40);
  expect(megabits(2560, 1440, 30)).toBeCloseTo(17.8, 1);
});

it.each([
  [60, [0, 1, 2, 3]],
  [30, [0, 2, 4, 6]],
])('gives each frame its time in the file, at %i per second', async (fps, frames) => {
  added.length = 0;
  const drawn: number[] = [];
  await exportVideo({
    canvas: { width: 3840, height: 2160 } as HTMLCanvasElement,
    draw: async (frame) => {
      drawn.push(frame);
    },
    frames,
    fps,
    onProgress() {},
    signal: new AbortController().signal,
  });
  expect(drawn).toEqual(frames);
  expect(added).toEqual([0, 1, 2, 3].map((index) => [index / fps, 1 / fps]));
});

it.each([
  [['prefer-hardware', 'no-preference'], 'prefer-hardware'],
  // As Chrome on Linux, and computers without a graphics card.
  [['no-preference'], 'no-preference'],
])('with the encoders %j, uses %s', async (available, used) => {
  encoder.available = available;
  expect(await canExportVideo({ width: 1920, height: 1080, fps: 30 })).toBe(true);
  await exportVideo({
    canvas: { width: 1920, height: 1080 } as HTMLCanvasElement,
    draw: async () => {},
    frames: [0],
    fps: 30,
    onProgress() {},
    signal: new AbortController().signal,
  });
  expect(encoder.used).toBe(used);
});

it('says that a browser without any encoder cannot export', async () => {
  encoder.available = [];
  expect(await canExportVideo({ width: 1920, height: 1080, fps: 30 })).toBe(false);
});
