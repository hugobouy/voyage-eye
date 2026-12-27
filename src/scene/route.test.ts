import { describe, expect, it } from 'vitest';
import type { SavedJourney } from '../core/api.ts';
import type { Call, Journey } from '../core/journey.ts';
import { callIndexes, createRoute, positionAt, travelled } from './route.ts';

const route = createRoute({
  line: [
    [0, 0],
    [1, 0],
    [1, 0],
    [3, 0],
  ],
  distance: 300,
  passes: [],
});

describe('route', () => {
  it('spreads the distance of the path along its line', () => {
    expect(route.metres.map(Math.round)).toEqual([0, 100, 100, 300]);
    expect(positionAt(route, 200).x * 360 - 180).toBeCloseTo(2);
  });

  it('has a start and an end', () => {
    expect(positionAt(route, 0)).toEqual(route.points[0]);
    expect(positionAt(route, 300)).toEqual(route.points[3]);
    expect(travelled(route, 200)).toHaveLength(4);
  });

  it('can be a single point', () => {
    const point = createRoute({ line: [[2, 48]], distance: 0, passes: [0, 0] });
    expect(positionAt(point, 0)).toEqual(point.points[0]);
    expect(travelled(point, 0).at(-1)).toEqual(point.points[0]);
  });
});

describe('callIndexes', () => {
  const call: Call = { station: { id: 'a', name: 'A', position: [0, 0], timeZone: 'Europe/Paris' } };
  const journey: Journey = {
    mode: 'rail',
    serviceName: 'Train',
    serviceDate: '2026-12-17',
    calls: [call, call, call],
    provenance: { kind: 'manual', sourceId: 'manual' },
  };
  const line: [number, number][] = [[0, 0]];

  it('leaves out the via points', () => {
    const saved: SavedJourney = {
      ...journey,
      id: '1',
      via: [
        { position: [0, 0], afterCall: 0 },
        { position: [0, 0], afterCall: 1 },
        { position: [0, 0], afterCall: 1 },
      ],
    };
    expect(callIndexes(saved, { line, distance: 0, passes: [0, 10, 20, 30, 40, 50] })).toEqual([0, 20, 50]);
  });

  it('rejects the path of another journey', () => {
    expect(() => callIndexes(journey, { line, distance: 0, passes: [0, 10] })).toThrow(RangeError);
  });
});
