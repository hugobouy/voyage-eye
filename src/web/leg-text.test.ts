import { expect, it } from 'vitest';
import { DEFAULT_FORMAT } from '../core/format.ts';
import type { Leg, LngLat } from '../core/journey.ts';
import type { LegCourse } from '../core/legs.ts';
import { type RouteStatus, routeToFind } from './leg-routes.ts';
import { describeLostVia, describeMissingRoutes, legWarnings } from './leg-text.ts';

const places = {
  'Paris Nord': [2.355, 48.881],
  'Paris Gare de Lyon': [2.373, 48.845],
  Holyhead: [-4.631, 53.308],
  'Holyhead Port': [-4.62, 53.314],
  Caen: [-0.348, 49.176],
  Ouistreham: [-0.25, 49.284],
  Lyon: [4.86, 45.76],
} satisfies Record<string, LngLat>;
type Place = keyof typeof places;

function leg(from: Place, to: Place, serviceDate = '2026-12-17', arrival?: string): Leg {
  const station = (name: Place) => ({ id: name, name, position: places[name] as LngLat, timeZone: 'Europe/Paris' });
  return {
    mode: 'rail',
    serviceName: 'Train',
    serviceDate,
    calls: [{ station: station(from) }, { station: station(to), ...(arrival && { arrival }) }],
    provenance: { kind: 'manual', sourceId: 'manual' },
  };
}

it('finds nothing wrong with legs that meet in the same city', () => {
  expect(legWarnings(undefined, leg('Paris Nord', 'Lyon'), DEFAULT_FORMAT)).toEqual([]);
  expect(legWarnings(leg('Lyon', 'Paris Gare de Lyon'), leg('Paris Nord', 'Caen'), DEFAULT_FORMAT)).toEqual([]);
  expect(legWarnings(leg('Lyon', 'Holyhead'), leg('Holyhead Port', 'Caen'), DEFAULT_FORMAT)).toEqual([]);
  expect(legWarnings(leg('Lyon', 'Caen'), leg('Ouistreham', 'Lyon'), DEFAULT_FORMAT)).toEqual([]);
});

it('warns when a leg starts far from the end of the one before', () => {
  expect(legWarnings(leg('Caen', 'Paris Nord'), leg('Lyon', 'Paris Nord'), DEFAULT_FORMAT)).toEqual([
    expect.stringMatching(/^Starts at Lyon, about 39\d km from Paris Nord, where the leg before ends\./),
  ]);
});

it('warns when a leg is dated before the end of the one before', () => {
  const night = leg('Lyon', 'Paris Nord', '2026-12-17', '2026-12-18T07:00:00+01:00');
  expect(legWarnings(night, leg('Paris Nord', 'Caen', '2026-12-18'), DEFAULT_FORMAT)).toEqual([]);
  expect(legWarnings(night, leg('Paris Nord', 'Caen', '2026-12-17'), DEFAULT_FORMAT)).toEqual([
    'Dated before the end of the leg before, on 18 December 2026. Check the dates and the order.',
  ]);
});

it('says before saving that via points go, and only then', () => {
  const before = leg('Paris Nord', 'Lyon');
  const same: LegCourse = { mode: 'rail', stationIds: ['Paris Nord', 'Lyon'] };
  expect(describeLostVia(before, 2, same)).toBeUndefined();
  expect(describeLostVia(before, 0, { ...same, mode: 'bus' })).toBeUndefined();
  expect(describeLostVia(before, 1, { ...same, mode: 'bus' })).toContain('removes the via point of this leg');
  expect(describeLostVia(before, 2, { ...same, stationIds: ['Lyon', 'Paris Nord'] })).toContain('the 2 via points');
  expect(describeLostVia(before, 2, { ...same, stationIds: ['Paris Nord', 'Caen', 'Lyon'] })).toBeDefined();
});

it('names the legs that block the video, also when they have the same name', () => {
  const found: RouteStatus = { kind: 'found' };
  const finding: RouteStatus = { kind: 'finding' };
  const failed: RouteStatus = { kind: 'failed', failure: { step: 'find', code: 'path-not-found' } };
  const missing = (...statuses: RouteStatus[]) =>
    describeMissingRoutes(
      statuses.map((status, index) => ({
        ...routeToFind({ ...leg('Lyon', 'Caen'), id: String(index), via: [] }),
        status,
      })),
    );
  expect(missing(found, found)).toBeUndefined();
  expect(missing(found, finding)).toBe('Finding the route of leg 2 (Train)…');
  expect(missing(failed, finding, failed)).toBe(
    'A video needs the route of every leg. Not available: leg 1 (Train) and leg 3 (Train).',
  );
  // Always in sight, so it stays short.
  expect(missing(failed, finding, failed, failed)).toBe('A video needs the route of every leg. 3 legs have no route.');
  expect(missing(finding, finding, finding)).toBe('Finding the route of 3 legs…');
});
