import { expect, it } from 'vitest';
import type { LngLat } from '../core/journey.ts';
import type { Path } from '../core/path.ts';
import { toLngLat } from './mercator.ts';
import { createTrip, momentAt } from './trip.ts';

const path = (from: LngLat, to: LngLat, distance: number, isIndicative?: boolean): Path => ({
  line: [from, to],
  distance,
  passes: [0, 1],
  ...(isIndicative && { isIndicative }),
});
const trip = createTrip([path([0, 45], [4, 45], 300_000), path([5, 45], [6, 45], 80_000, true)]);
const [first, second] = trip.spans as [{ start: number; end: number }, { start: number; end: number }];
const at = (seconds: number) => {
  const { position, ...moment } = momentAt(trip, seconds * 60);
  return { ...moment, lng: toLngLat(position)[0] };
};

it('travels the legs one after the other', () => {
  expect(at(0)).toEqual({ leg: 0, legMetres: 0, metres: 0, lng: 0 });
  expect(at((second.start + second.end) / 2)).toEqual({
    leg: 1,
    legMetres: expect.closeTo(40_000),
    metres: expect.closeTo(340_000),
    lng: expect.closeTo(5.5),
  });
  expect(at(trip.seconds)).toEqual({ leg: 1, legMetres: 80_000, metres: 380_000, lng: expect.closeTo(6) });
  expect(trip.distance).toBe(380_000);
});

it('crosses to the next leg without counting distance', () => {
  expect(at((first.end + second.start) / 2)).toEqual({
    leg: 0,
    legMetres: 300_000,
    metres: 300_000,
    lng: expect.closeTo(4.5),
  });
});

it('does not know the exact distance when one leg is indicative', () => {
  expect(trip.isIndicative).toBe(true);
  expect(createTrip([path([0, 45], [4, 45], 300_000)]).isIndicative).toBe(false);
});

it('waits at the change when the next leg starts at the same place', () => {
  const joined = createTrip([path([0, 45], [4, 45], 300_000), path([4, 45], [6, 45], 80_000)]);
  const [{ end }, { start }] = joined.spans as [typeof first, typeof first];
  const { position } = momentAt(joined, ((start + end) / 2) * 60);
  expect(toLngLat(position)[0]).toBeCloseTo(4);
});
