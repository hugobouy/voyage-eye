import { expect, it } from 'vitest';
import { DEFAULT_FORMAT } from '../core/format.ts';
import type { Leg } from '../core/journey.ts';
import {
  describeDates,
  describeLegs,
  describeProvenance,
  describeRoute,
  describeSource,
  describeStops,
  describeTimes,
  describeTransport,
  endDate,
  journeyName,
  localDate,
  routeName,
} from './journey-text.ts';

function legThrough(...names: string[]): Leg {
  return {
    mode: 'rail',
    serviceName: 'TGV INOUI 6607',
    serviceDate: '2025-11-03',
    calls: names.map((name) => ({ station: { id: name, name, position: [2, 48], timeZone: 'Europe/Paris' } })),
    provenance: { kind: 'manual', sourceId: 'manual' },
  };
}

it('gives the ends of the journey and counts the stops in between', () => {
  expect(describeRoute(legThrough('Paris', 'Dijon', 'Lyon'))).toBe('Paris to Lyon');
  expect(describeStops(legThrough('Paris', 'Lyon'))).toBe('No stops in between');
  expect(describeStops(legThrough('Paris', 'Dijon', 'Lyon'))).toBe('1 stop in between');
  expect(describeStops(legThrough('Paris', 'Dijon', 'Mâcon', 'Lyon'))).toBe('2 stops in between');
});

it('never presents a timetable as proof that the train ran', () => {
  expect(describeProvenance({ kind: 'manual', sourceId: 'manual' }, DEFAULT_FORMAT)).toBe('Entered by hand');
  expect(describeProvenance({ kind: 'scheduled', sourceId: 'sncf', snapshotDate: '2025-11-01' }, DEFAULT_FORMAT)).toBe(
    'From the timetable of 1 November 2025: what was planned, not proof that the train ran',
  );
  expect(describeProvenance({ kind: 'observed', sourceId: 'sncf' }, DEFAULT_FORMAT)).toBe(
    'From records of the train running',
  );
});

it('gives the calendar date here, not in UTC', () => {
  expect(localDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  expect(localDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
});

it('gives times as clocks at the stations show them', () => {
  expect(describeTimes(run('Europe/Paris', '2026-12-17T10:52:00+01:00', '2026-12-17T12:14:00+01:00'))).toBe(
    '10:52 – 12:14',
  );
  expect(describeTimes(run('Europe/Paris', '2026-12-17T21:52:00+01:00', '2026-12-18T07:05:00+01:00'))).toBe(
    '21:52 – 07:05 the next day',
  );
});

it('says that times are local when the clocks at both ends differ', () => {
  const times = (timeZone: string, departure: string, arrival: string) =>
    describeTimes(run(timeZone, departure, arrival));
  expect(times('Europe/London', '2026-12-17T08:42:00+01:00', '2026-12-17T10:00:00+00:00')).toBe(
    '08:42 – 10:00 (local times)',
  );
  expect(times('Europe/Lisbon', '2026-12-18T00:10:00+01:00', '2026-12-17T23:40:00+00:00')).toBe(
    '00:10 – 23:40 the day before (local times)',
  );
  // Another name, but the same time as in Paris. Also on the night when the clocks change during the journey.
  expect(times('Europe/Rome', '2026-10-24T21:00:00+02:00', '2026-10-25T06:00:00+01:00')).toBe(
    '21:00 – 06:00 the next day',
  );
});

/** A train from Paris to a station in the given time zone. */
function run(timeZone: string, departure: string, arrival: string): Leg {
  const station = { id: 'a', name: 'A', position: [2, 48] as [number, number], timeZone: 'Europe/Paris' };
  return {
    ...legThrough(),
    calls: [
      { station, departure },
      { station: { ...station, id: 'b', timeZone }, arrival },
    ],
  };
}

it('names a journey by its train, or by its two ends when it has several legs', () => {
  const train = legThrough('Paris', 'Dijon', 'Lyon');
  const bus: Leg = { ...legThrough('Lyon', 'Grenoble'), mode: 'bus', serviceDate: '2025-11-04' };
  expect(journeyName({ legs: [train] })).toBe('TGV INOUI 6607');
  expect(describeDates({ legs: [train] }, DEFAULT_FORMAT)).toBe('3 November 2025');
  expect(journeyName({ legs: [train, bus] })).toBe('Paris to Grenoble');
  expect(describeLegs({ legs: [train, bus] })).toBe('2 legs: train, bus');
  expect(describeDates({ legs: [train, train] }, DEFAULT_FORMAT)).toBe('3 November 2025');
  // Also when the legs are in the wrong order.
  expect(describeDates({ legs: [train, bus] }, DEFAULT_FORMAT)).toMatch(/^3\s*–\s*4 November 2025$/);
  expect(describeDates({ legs: [bus, train] }, DEFAULT_FORMAT)).toMatch(/^3\s*–\s*4 November 2025$/);
});

it('takes the end of a leg from its arrival, or else from its date', () => {
  expect(endDate(run('Europe/Paris', '2026-12-17T21:52:00+01:00', '2026-12-18T07:05:00+01:00'))).toBe('2026-12-18');
  expect(endDate(legThrough('Paris', 'Lyon'))).toBe('2025-11-03');
});

it('names the timetable of a leg without saying that the train ran', () => {
  expect(describeSource({ kind: 'scheduled', sourceId: 'sncf', snapshotDate: '2025-11-01' }, DEFAULT_FORMAT)).toBe(
    'From the timetable of 1 November 2025',
  );
});

it('says what the traveller took, with the type when the name does not tell', () => {
  const train: Leg = { ...legThrough('Paris', 'Lyon'), operator: 'SNCF Voyageurs' };
  const ferry: Leg = { ...train, mode: 'ferry', serviceName: 'Ulysses', operator: 'Irish Lines' };
  expect(describeTransport({ legs: [train] })).toBe('TGV INOUI 6607, SNCF Voyageurs');
  expect(describeTransport({ legs: [ferry] })).toBe('Ferry Ulysses, Irish Lines');
  expect(describeTransport({ legs: [{ ...ferry, serviceName: 'Night ferry' }] })).toBe('Night ferry, Irish Lines');
  expect(describeTransport({ legs: [train, ferry] })).toBe('2 legs: train, ferry');
});

it('names a journey after its ends, with one leg or several', () => {
  expect(routeName({ legs: [legThrough('Paris', 'Dijon', 'Lyon')] })).toBe('Paris to Lyon');
  expect(routeName({ legs: [legThrough('Paris', 'Lyon'), legThrough('Lyon', 'Nice')] })).toBe('Paris to Nice');
});
