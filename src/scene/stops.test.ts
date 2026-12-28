import { describe, expect, it } from 'vitest';
import type { Leg, LngLat } from '../core/journey.ts';
import { finalView } from './camera.ts';
import type { VideoLeg } from './project.ts';
import { stopsOf } from './stops.ts';
import { createTrip } from './trip.ts';

type Call = [name: string, position: LngLat];

const ride = (...calls: Call[]): VideoLeg => {
  const leg: Leg = {
    mode: 'rail',
    serviceName: 'Train',
    serviceDate: '2026-12-17',
    calls: calls.map(([name, position]) => ({ station: { id: name, name, position, timeZone: 'Europe/Paris' } })),
    provenance: { kind: 'manual', sourceId: 'manual' },
  };
  return { leg, path: { line: calls.map(([, at]) => at), distance: 300_000, passes: calls.map((_, i) => i) } };
};
const stops = (...legs: VideoLeg[]) => {
  const trip = createTrip(legs.map(({ path }) => path));
  return stopsOf({ legs, from: 'From', to: 'To', look: 'atlas' }, trip, finalView(trip));
};
const summary = (list: ReturnType<typeof stops>) =>
  list.map(({ name, isEnd, isChange }) => `${name}${isEnd ? ' (end)' : isChange ? ' (change)' : ''}`);

const lille: Call = ['Lille', [3.07, 50.63]];
const marseille: Call = ['Marseille', [5.38, 43.3]];
const nord: Call = ['Paris Gare du Nord', [2.355, 48.88]];
const lyon: Call = ['Paris Gare de Lyon', [2.373, 48.844]];

describe('stopsOf', () => {
  it('uses the names of the title at the ends', () => {
    expect(summary(stops(ride(lille, nord, marseille)))).toEqual(['From (end)', 'Paris Gare du Nord', 'To (end)']);
  });

  it('makes one stop of two stations that nearly touch, with what their names share', () => {
    expect(summary(stops(ride(lille, nord), ride(lyon, marseille)))).toEqual([
      'From (end)',
      'Paris (change)',
      'To (end)',
    ]);
  });

  it('keeps the name of the arrival when the two share nothing', () => {
    const port: Call = ['Port Maritime', [2.36, 48.88]];
    expect(summary(stops(ride(lille, nord), ride(port, marseille)))[1]).toBe('Paris Gare du Nord (change)');
    const [gareA, gareB]: Call[] = [
      ['Gare du Nord', nord[1]],
      ['Gare de Lyon', lyon[1]],
    ] as [Call, Call];
    expect(summary(stops(ride(lille, gareA as Call), ride(gareB as Call, marseille)))[1]).toBe('Gare du Nord (change)');
  });

  it('keeps two stops when they are apart', () => {
    const list = stops(ride(['Creil', [2.47, 49.26]], nord), ride(lyon, ['Melun', [2.65, 48.53]]));
    expect(summary(list)).toEqual([
      'From (end)',
      'Paris Gare du Nord (change)',
      'Paris Gare de Lyon (change)',
      'To (end)',
    ]);
    // The second one is reached after the crossing.
    expect(list[2]?.arrival).toBeGreaterThan((list[1]?.arrival as number) + 10);
  });

  it('joins the ends of a journey there and back, even on two tracks', () => {
    const back: Call = ['Lille', [3.071, 50.631]];
    const legs = [ride(lille, marseille), ride(marseille, back)];
    const trip = createTrip(legs.map(({ path }) => path));
    const list = stopsOf({ legs, from: 'Lille', to: 'Lille', look: 'atlas' }, trip, finalView(trip));
    expect(list.at(-1)?.position).toEqual(list[0]?.position);
  });
});
