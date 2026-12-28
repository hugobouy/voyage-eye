import { describe, expect, it } from 'vitest';
import { framesFor, type VideoLeg } from './project.ts';

describe('frames of the exported file', () => {
  const legs = [{} as VideoLeg];

  it('are all those of the scene at 60 per second', () => {
    const frames = framesFor({ legs }, 60);
    expect(frames).toHaveLength(480);
    expect(frames.slice(0, 3)).toEqual([0, 1, 2]);
    expect(frames.at(-1)).toBe(479);
  });

  it('are every second one at 30, for the same length', () => {
    const frames = framesFor({ legs }, 30);
    expect(frames).toHaveLength(240);
    expect(frames.slice(0, 3)).toEqual([0, 2, 4]);
    expect(frames.at(-1)).toBe(478);
  });
});
