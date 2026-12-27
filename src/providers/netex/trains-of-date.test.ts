import { expect, test } from 'vitest';
import { FEEDS, type Feed, type Train } from './feeds.ts';
import { trainsOfDate } from './trains-of-date.ts';

const feed = FEEDS[0] as Feed;
const hour = 3600;

/** A train from A at 9:00 to B at 10:00, every day of December 2026 except for what a test says. */
const train = (id: string, changes: Partial<Train> = {}): Train => ({
  id,
  serviceName: `Frecciarossa ${id}`,
  days: [{ from: '2026-12-01', bits: '1'.repeat(31) }],
  calls: [
    { stop: stop('A'), departure: 9 * hour, canBoard: true, canAlight: false },
    { stop: stop('B'), arrival: 10 * hour, canBoard: false, canAlight: true },
  ],
  ...changes,
});
const stop = (name: string) => ({ code: name, name, position: [12, 42] as [number, number] });
const iso = (time: number | undefined) => new Date(time ?? Number.NaN).toISOString();
const ids = (trains: Train[], date: string) => trainsOfDate(trains, date, feed)?.map(({ id }) => id);

test('gives the trains of the date and of the day before, in Italian time', () => {
  const trains = trainsOfDate([train('1')], '2026-12-11', feed);
  expect(trains?.map(({ id }) => id)).toEqual(['it-trenitalia/2026-12-10/1', 'it-trenitalia/2026-12-11/1']);
  expect(trains?.[1]).toMatchObject({ serviceName: 'Frecciarossa 1', operator: 'Trenitalia' });
  expect(iso(trains?.[1]?.calls[0]?.departure)).toBe('2026-12-11T08:00:00.000Z');
});

test('picks the variant of a train that is valid on the date', () => {
  const variants = [
    train('old', { days: [{ from: '2026-12-01', bits: '1111100000' }] }),
    train('new', { days: [{ from: '2026-12-06', bits: '11111' }] }),
  ];
  expect(ids(variants, '2026-12-05')).toEqual(['it-trenitalia/2026-12-04/old', 'it-trenitalia/2026-12-05/old']);
  expect(ids(variants, '2026-12-06')).toEqual(['it-trenitalia/2026-12-05/old', 'it-trenitalia/2026-12-06/new']);
});

test('reads a time after midnight on the next day, also when the clocks change', () => {
  const night = train('night', {
    days: [{ from: '2027-03-27', bits: '11' }],
    calls: [{ stop: stop('A'), arrival: 30 * hour, departure: 30 * hour, canBoard: true, canAlight: true }],
  });
  const [first] = trainsOfDate([night], '2027-03-27', feed) ?? [];
  expect(iso(first?.calls[0]?.departure)).toBe('2027-03-28T04:00:00.000Z'); // 6:00 in Rome, already in summer time
});

test('does not cover a date without trains, or with only a few announced early', () => {
  const trains = Array.from({ length: 20 }, (_, i) => train(`${i}`));
  const early = train('early', { days: [{ from: '2027-01-05', bits: '1' }] });
  expect(ids(trains, '2027-01-02')).toBeUndefined();
  expect(ids([...trains, early], '2027-01-05')).toBeUndefined();
});

test('uses a part of a journey with a change only when the train has no entry of its own', () => {
  const days = [{ from: '2026-12-10', bits: '01' }];
  const calls = train('').calls;
  const trains = [
    train('whole', { serviceName: 'Italo 1' }),
    train('part', { serviceName: 'Italo 1', days, isPart: true }),
    train('short', { serviceName: 'Italo 2', days, isPart: true }),
    train('long', { serviceName: 'Italo 2', days, isPart: true, calls: [...calls, ...calls] }),
  ];
  expect(ids(trains, '2026-12-11')?.slice(1)).toEqual([
    'it-trenitalia/2026-12-11/whole',
    'it-trenitalia/2026-12-11/long',
  ]);
});
