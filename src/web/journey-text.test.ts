import { expect, it } from 'vitest';
import type { Journey } from '../core/journey.ts';
import {
  describeProvenance,
  describeRoute,
  describeStops,
  describeTimes,
  formatDate,
  localDate,
} from './journey-text.ts';

function journeyThrough(...names: string[]): Journey {
  return {
    mode: 'rail',
    serviceName: 'TGV INOUI 6607',
    serviceDate: '2025-11-03',
    calls: names.map((name) => ({ station: { id: name, name, position: [2, 48], timeZone: 'Europe/Paris' } })),
    provenance: { kind: 'manual', sourceId: 'manual' },
  };
}

it('writes the date without shifting it', () => {
  expect(formatDate('2025-11-03')).toBe('3 November 2025');
  expect(formatDate('2025-01-01')).toBe('1 January 2025');
});

it('gives the ends of the journey and counts the stops in between', () => {
  expect(describeRoute(journeyThrough('Paris', 'Dijon', 'Lyon'))).toBe('Paris to Lyon');
  expect(describeStops(journeyThrough('Paris', 'Lyon'))).toBe('No stops in between');
  expect(describeStops(journeyThrough('Paris', 'Dijon', 'Lyon'))).toBe('1 stop in between');
  expect(describeStops(journeyThrough('Paris', 'Dijon', 'Mâcon', 'Lyon'))).toBe('2 stops in between');
});

it('never presents a timetable as proof that the train ran', () => {
  expect(describeProvenance({ kind: 'manual', sourceId: 'manual' })).toBe('Entered by hand');
  expect(describeProvenance({ kind: 'scheduled', sourceId: 'sncf', snapshotDate: '2025-11-01' })).toBe(
    'From the timetable of 1 November 2025: what was planned, not proof that the train ran',
  );
  expect(describeProvenance({ kind: 'observed', sourceId: 'sncf' })).toBe('From records of the train running');
});

it('gives the calendar date here, not in UTC', () => {
  expect(localDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  expect(localDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
});

it('gives times as clocks at the stations show them', () => {
  const run = (departure: string, arrival: string) => {
    const journey = journeyThrough('Paris', 'London');
    const [first, last] = journey.calls;
    return {
      ...journey,
      calls:
        first && last
          ? [
              { ...first, departure },
              { ...last, arrival },
            ]
          : [],
    };
  };
  expect(describeTimes(run('2026-12-17T08:42:00+01:00', '2026-12-17T10:00:00+00:00'))).toBe('08:42 – 10:00');
  expect(describeTimes(run('2026-12-17T21:52:00+01:00', '2026-12-18T07:05:00+01:00'))).toBe(
    '21:52 – 07:05 the next day',
  );
});
