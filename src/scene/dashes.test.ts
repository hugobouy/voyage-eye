import { describe, expect, it } from 'vitest';
import type { Path } from '../core/path.ts';
import { finalView, viewAt } from './camera.ts';
import { dashesAt } from './dashes.ts';
import { scaleAt } from './mercator.ts';
import { createRoute, lengthOf } from './route.ts';
import { createTrip } from './trip.ts';

const path: Path = {
  line: [
    [-4.62, 53.31],
    [-6.21, 53.35],
  ],
  distance: 106_000,
  passes: [0, 1],
};
const trip = createTrip([path]);
const { zoom } = finalView(trip);
const length = lengthOf(createRoute(path)) * scaleAt(zoom);

/** Pixels without line around a place, given as a share of the route. 0 when a dash covers it. */
function gapAt(share: number, closer: number): number {
  const { pattern, offset } = dashesAt(length, closer);
  const total = pattern.reduce((sum, part) => sum + part, 0);
  let position = (share * length * 2 ** closer + offset + total) % total;
  for (const [index, part] of pattern.entries()) {
    if (position < part) return index % 2 ? part : 0;
    position -= part;
  }
  return 0;
}

describe('dashes', () => {
  const closers = Array.from({ length: 480 }, (_, frame) => viewAt(trip, frame).zoom - zoom);
  const count = Math.round(length / 34);

  it('keep their gaps at the same places on the ground while the camera moves', () => {
    expect(Math.max(...closers)).toBeGreaterThan(2);
    for (let gap = 0; gap <= count; gap++) {
      for (const closer of closers) expect(gapAt(gap / count, closer)).toBeCloseTo(22, 6);
    }
  });

  it('open and close the other gaps little by little', () => {
    // Halfway between two gaps of the final view.
    const widths = closers.map((closer) => gapAt(10.5 / count, closer));
    expect(widths[0]).toBeCloseTo(22, 6);
    expect(widths.at(-1)).toBe(0);
    const steps = widths.slice(1).map((width, i) => width - (widths[i] as number));
    expect(Math.max(...steps)).toBeLessThan(1e-6);
    expect(Math.min(...steps)).toBeGreaterThan(-2);
  });

  it('can be drawn on a route of any length', () => {
    for (const pixels of [0, 1, 29, 1000]) {
      for (const closer of [0, 0.7, 2.6]) {
        const { pattern } = dashesAt(pixels, closer);
        expect(pattern.every((part) => Number.isFinite(part) && part >= 0)).toBe(true);
      }
    }
  });
});
