import { expect, it } from 'vitest';
import { bitrateFor } from './export-video.ts';

it('gives fewer bits to fewer pixels and frames', () => {
  const megabits = (width: number, height: number, fps: number) => bitrateFor({ width, height, fps }) / 1_000_000;
  expect(megabits(3840, 2160, 60)).toBe(60);
  expect(megabits(1920, 1080, 60)).toBe(15);
  expect(megabits(3840, 2160, 30)).toBe(40);
  expect(megabits(2560, 1440, 30)).toBeCloseTo(17.8, 1);
});
