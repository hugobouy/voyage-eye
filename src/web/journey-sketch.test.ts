import { expect, it } from 'vitest';
import type { SavedJourney, SavedLeg } from '../core/api.ts';
import type { LngLat } from '../core/journey.ts';
import { PICTURE, sketchLegs } from './journey-sketch.ts';

function legThrough(positions: LngLat[], sketch?: { line: LngLat[]; isIndicative?: boolean }): SavedLeg {
  return {
    id: 'leg',
    mode: 'rail',
    serviceName: 'Train',
    serviceDate: '2026-12-17',
    calls: positions.map((position, index) => ({
      station: { id: String(index), name: `Stop ${index}`, position, timeZone: 'Europe/Paris' },
    })),
    provenance: { kind: 'manual', sourceId: 'manual' },
    via: [],
    ...(sketch && { sketch: { madeFor: 'these stops', distance: 1000, ...sketch } }),
  };
}

const sketch = (...legs: SavedLeg[]) => sketchLegs({ id: 'journey', legs } satisfies SavedJourney);
const numbers = (points = '') => points.split(' ').map((point) => point.split(',').map(Number));

it('fills the picture up to its margins, with north at the top', () => {
  const [wide] = sketch(
    legThrough([], {
      line: [
        [0, 0],
        [20, 5],
      ],
    }),
  );
  const [[left, bottom], [right, top]] = numbers(wide?.points) as [[number, number], [number, number]];
  expect([left, right]).toEqual([28, PICTURE.width - 28]);
  expect(bottom).toBeGreaterThan(top);
  const [high] = sketch(
    legThrough([], {
      line: [
        [0, 0],
        [1, 20],
      ],
    }),
  );
  expect(numbers(high?.points).map(([, y]) => y)).toEqual([PICTURE.height - 28, 28]);
});

it('keeps the proportions of the map', () => {
  // Near the equator, a degree is as long in both directions.
  const [square] = sketch(
    legThrough([], {
      line: [
        [0, -0.5],
        [1, 0.5],
      ],
    }),
  );
  const [[left, bottom], [right, top]] = numbers(square?.points) as [[number, number], [number, number]];
  expect(right - left).toBeCloseTo(bottom - top, 0);
});

it('draws all legs at the same scale, and tells a known route from an indicative or a missing one', () => {
  const legs = sketch(
    legThrough(
      [
        [0, 0],
        [1, 0],
      ],
      {
        line: [
          [0, 0],
          [1, 0],
        ],
      },
    ),
    legThrough(
      [
        [1, 0],
        [2, 0],
      ],
      {
        line: [
          [1, 0],
          [2, 0],
        ],
        isIndicative: true,
      },
    ),
    legThrough([
      [2, 0],
      [3, 0],
      [4, 0],
    ]),
  );
  expect(legs.map(({ kind }) => kind)).toEqual(['solid', 'dashed', 'unknown']);
  expect(legs.map(({ points }) => numbers(points).map(([x]) => x))).toEqual([
    [28, 94],
    [94, 160],
    [160, 226, 292],
  ]);
});

it('draws a journey that stays at one place in the middle', () => {
  const [leg] = sketch(
    legThrough([
      [2, 48],
      [2, 48],
    ]),
  );
  expect(leg?.points).toBe('160.0,90.0 160.0,90.0');
});
