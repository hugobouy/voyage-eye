import { expect, it, vi } from 'vitest';
import { bitrateFor, exportVideo } from './export-video.ts';

/** What the encoder is given: the time and the length of each frame, in seconds. */
const added = vi.hoisted((): [number, number][] => []);

vi.mock('mediabunny', () => ({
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
