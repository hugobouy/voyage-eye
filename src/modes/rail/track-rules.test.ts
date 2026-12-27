import { expect, test } from 'vitest';
import { trackSpeed } from './track-rules.ts';

test.each([
  [{}, 80],
  [{ usage: 'main' }, 120],
  [{ usage: 'branch' }, 80],
  [{ usage: 'main', highspeed: 'yes' }, 250],
  [{ usage: 'main', maxspeed: '160' }, 160],
  [{ maxspeed: '100 mph' }, 160.9],
  [{ usage: 'main', maxspeed: 'signals' }, 120],
  [{ maxspeed: '350' }, 320],
  [{ maxspeed: '100', service: 'siding' }, 20],
  [{ maxspeed: '100', service: 'crossover' }, 60],
  [{ maxspeed: '30', service: 'crossover' }, 30],
  [{ maxspeed: '100', usage: 'industrial' }, 20],
])('speed of a track tagged %o is %d km/h', (tags, speed) => {
  expect(trackSpeed(tags)).toBeCloseTo(speed, 3);
});
