import { expect, it } from 'vitest';
import { newestOnly } from './newest-only.ts';

it('draws one frame at a time, skips the ones in between and ends on the newest', async () => {
  const drawn: number[] = [];
  let running = 0;
  const request = newestOnly(async (frame) => {
    running++;
    expect(running).toBe(1);
    await Promise.resolve();
    drawn.push(frame);
    running--;
  });

  request(1);
  request(2);
  await request(3);
  expect(drawn).toEqual([1, 3]);

  await request(4);
  expect(drawn).toEqual([1, 3, 4]);
});

it('draws again after a failure', async () => {
  const drawn: number[] = [];
  const request = newestOnly(async (frame) => {
    if (frame === 1) throw new Error('No map');
    drawn.push(frame);
  });

  await expect(request(1)).rejects.toThrow('No map');
  await request(2);
  expect(drawn).toEqual([2]);
});
