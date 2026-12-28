import { describe, expect, it } from 'vitest';
import { framesFor, type VideoLeg } from './project.ts';

describe('frames of the exported file', () => {
  const legs = [{} as VideoLeg];

  it('are all those of the scene at 60 per second', () => {
    const frames = framesFor({ legs, length: 'normal' }, 60);
    expect(frames).toHaveLength(480);
    expect(frames.slice(0, 3)).toEqual([0, 1, 2]);
    expect(frames.at(-1)).toBe(479);
  });

  it('are every second one at 30, for the same length', () => {
    const frames = framesFor({ legs, length: 'normal' }, 30);
    expect(frames).toHaveLength(240);
    expect(frames.slice(0, 3)).toEqual([0, 2, 4]);
    expect(frames.at(-1)).toBe(478);
  });

  it.each([
    ['short', 1, 6],
    ['short', 2, 7.5],
    ['short', 4, 10.5],
    ['short', 20, 12],
    ['normal', 2, 10],
    ['normal', 20, 16],
    ['long', 1, 12],
    ['long', 2, 15],
    ['long', 20, 24],
  ] as const)('last exactly as long at both speeds: %s, %i legs, %d seconds', (length, count, seconds) => {
    const project = { legs: Array<VideoLeg>(count).fill({} as VideoLeg), length };
    const [all, half] = [framesFor(project, 60), framesFor(project, 30)];
    expect([all.length / 60, half.length / 30]).toEqual([seconds, seconds]);
    expect(half).toEqual(all.filter((frame) => frame % 2 === 0));
  });
});
