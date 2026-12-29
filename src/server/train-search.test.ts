import { expect, test } from 'vitest';
import type { Station } from '../core/api.ts';
import type { LngLat } from '../core/journey.ts';
import type { TimetableCall, TimetableSource, TimetableTrain } from '../core/timetable.ts';
import { createStationDirectory } from './station-directory.ts';
import { createTrainSearch } from './train-search.ts';

const station = (id: string, position: LngLat, timeZone = 'Europe/Paris'): Station => ({
  id,
  name: `Station ${id}`,
  position,
  timeZone,
  country: 'FR',
});
const list = [
  { station: station('paris', [2.355, 48.88]), uic: '1' },
  { station: station('paris-suburban', [2.357, 48.88]) },
  { station: station('lille', [3.07, 50.63]), uic: '2' },
  { station: station('london', [-0.126, 51.53], 'Europe/London'), uic: '3' },
  { station: station('vigo', [-8.71, 42.24], 'Europe/Madrid'), uic: '5' },
  { station: station('porto', [-8.59, 41.15], 'Europe/Lisbon'), uic: '6' },
];
const stations = createStationDirectory(async () => list.map((each) => ({ aliases: [], ...each })));

const paris = { name: 'Paris-Nord', position: [2.355, 48.88] as LngLat, uic: '1' };
const lille = { name: 'Lille', position: [3.07, 50.63] as LngLat, uic: '2' };
const london = { name: 'St-Pancras', position: [-0.126, 51.53] as LngLat, uic: '3' };
const vigo = { name: 'Vigo', position: [-8.71, 42.24] as LngLat, uic: '5' };
const porto = { name: 'Porto', position: [-8.59, 41.15] as LngLat, uic: '6' };
const unknown = { name: 'Halt', position: [2.5, 49.5] as LngLat, uic: '4' };

const call = (stop: TimetableCall['stop'], time: string, more: Partial<TimetableCall> = {}): TimetableCall => ({
  stop,
  arrival: Date.parse(time),
  departure: Date.parse(time),
  canBoard: true,
  canAlight: true,
  ...more,
});
const train = (id: string, ...calls: TimetableCall[]): TimetableTrain => ({
  id,
  serviceName: id,
  operator: 'Op',
  calls,
});

/** Not used by the search. */
const coverage = { domesticIn: [], internationalIn: [], savedDays: async () => undefined };

function searchIn(...trains: TimetableTrain[]) {
  const source: TimetableSource = {
    id: 'feed',
    name: 'Feed',
    credit: 'Feed, open licence',
    shortCredit: 'Feed',
    ...coverage,
    load: async () => ({ snapshotDate: '2026-12-10', trains }),
  };
  const other: TimetableSource = {
    id: 'other',
    name: 'Other',
    credit: 'Other, open licence',
    ...coverage,
    load: async () => undefined,
  };
  return (from: string, to: string, date = '2026-12-17') =>
    createTrainSearch([source, other], stations).search({ date, from, to });
}
const ids = async (result: ReturnType<ReturnType<typeof searchIn>>) => (await result).trains.map(({ id }) => id);

test('gives the part of a train between two stations, with local times and its source', async () => {
  const search = searchIn(
    train(
      '9013',
      call(paris, '2026-12-17T07:42Z'),
      call(lille, '2026-12-17T08:40Z'),
      call(london, '2026-12-17T10:00Z'),
    ),
  );
  expect(await search('lille', 'london')).toEqual({
    trains: [
      {
        id: '9013',
        leg: {
          mode: 'rail',
          serviceName: '9013',
          operator: 'Op',
          serviceDate: '2026-12-17',
          calls: [
            {
              station: { id: 'lille', name: 'Station lille', position: [3.07, 50.63], timeZone: 'Europe/Paris' },
              arrival: '2026-12-17T09:40:00+01:00',
              departure: '2026-12-17T09:40:00+01:00',
            },
            {
              station: { id: 'london', name: 'Station london', position: [-0.126, 51.53], timeZone: 'Europe/London' },
              arrival: '2026-12-17T10:00:00+00:00',
              departure: '2026-12-17T10:00:00+00:00',
            },
          ],
          provenance: {
            kind: 'scheduled',
            sourceId: 'feed',
            snapshotDate: '2026-12-10',
            credit: 'Feed, open licence',
            shortCredit: 'Feed',
          },
        },
      },
    ],
    timetables: [
      { name: 'Feed', credit: 'Feed, open licence', snapshotDate: '2026-12-10' },
      { name: 'Other', credit: 'Other, open licence' },
    ],
  });
});

test('takes the credits of the copy, when it has its own', async () => {
  const credits = { credit: 'Feed, from the archive', shortCredit: 'Archive' };
  const trains = [train('1', call(paris, '2026-12-17T08:00Z'), call(lille, '2026-12-17T09:00Z'))];
  const source: TimetableSource = {
    id: 'feed',
    name: 'Feed',
    credit: 'Feed, open licence',
    ...coverage,
    load: async () => ({ snapshotDate: '2026-12-10', credits, trains }),
  };
  const found = await createTrainSearch([source], stations).search({ date: '2026-12-17', from: 'paris', to: 'lille' });
  expect(found.trains[0]?.leg.provenance).toMatchObject(credits);
  expect(found.timetables[0]?.credit).toBe(credits.credit);
});

test('only finds trains in the right direction, where passengers can get on and off', async () => {
  const search = searchIn(
    train('late', call(paris, '2026-12-17T12:00Z'), call(lille, '2026-12-17T13:00Z')),
    train('early', call(paris, '2026-12-17T08:00Z'), call(lille, '2026-12-17T09:00Z')),
    train('back', call(lille, '2026-12-17T08:00Z'), call(paris, '2026-12-17T09:00Z')),
    train('no boarding', call(paris, '2026-12-17T08:00Z', { canBoard: false }), call(lille, '2026-12-17T09:00Z')),
    train('no alighting', call(paris, '2026-12-17T08:00Z'), call(lille, '2026-12-17T09:00Z', { canAlight: false })),
  );
  expect(await ids(search('paris', 'lille'))).toEqual(['early', 'late']);
});

test('takes the local date at the departure station', async () => {
  const search = searchIn(
    train(
      'night',
      call(paris, '2026-12-16T21:00Z'),
      call(lille, '2026-12-16T23:30Z'),
      call(london, '2026-12-17T05:00Z'),
    ),
  );
  expect(await ids(search('lille', 'london', '2026-12-17'))).toEqual(['night']);
  expect(await ids(search('paris', 'london', '2026-12-17'))).toEqual([]);
  expect(await ids(search('paris', 'london', '2026-12-16'))).toEqual(['night']);
});

test('finds trains from another entry of the same station', async () => {
  const search = searchIn(train('one', call(paris, '2026-12-17T08:00Z'), call(lille, '2026-12-17T09:00Z')));
  expect(await ids(search('paris-suburban', 'lille'))).toEqual(['one']);
});

test('keeps a stop that is not in the station list', async () => {
  const search = searchIn(
    train(
      'one',
      call(paris, '2026-12-17T08:00Z'),
      call(unknown, '2026-12-17T08:30Z'),
      call(lille, '2026-12-17T09:00Z'),
    ),
  );
  const [found] = (await search('paris', 'lille')).trains;
  expect(found?.leg.calls[1]?.station).toEqual({
    id: 'stop:4',
    name: 'Halt',
    position: [2.5, 49.5],
    timeZone: 'Europe/Paris',
  });
});

test('shows the parts of a train that splits later on as one', async () => {
  const start = [call(paris, '2026-12-17T08:00Z'), call(lille, '2026-12-17T09:00Z')];
  const parts = [train('1', ...start, call(london, '2026-12-17T10:00Z')), train('2', ...start)];
  const search = searchIn(...parts.map((part) => ({ ...part, serviceName: 'Night train' })));
  expect(await ids(search('paris', 'lille'))).toEqual(['1']);
});

test('finds a station by the other code a timetable may use', async () => {
  const both = createStationDirectory(async () => [
    { station: station('susa', [7.67, 45.07]), aliases: [], uic: '35', otherUic: '222' },
    { station: station('nuova', [7.68, 45.06]), aliases: [], uic: '219', otherUic: '35' },
  ]);
  const idOf = async (uic: string) => (await both.match({ name: '', position: [0, 0], uic }))?.id;
  expect(await idOf('222')).toBe('susa');
  expect(await idOf('35')).toBe('susa');
});

test('refuses a station it does not know', async () => {
  await expect(searchIn()('paris', 'nowhere')).rejects.toMatchObject({ field: 'to' });
});

test('gives an unknown stop the same time zone whatever was searched before', async () => {
  const run = train(
    'one',
    call(paris, '2026-12-17T08:00Z'),
    call(unknown, '2026-12-17T08:30Z'),
    call(lille, '2026-12-17T09:00Z'),
  );
  const source: TimetableSource = {
    id: 'feed',
    name: 'Feed',
    credit: '',
    ...coverage,
    load: async () => ({ snapshotDate: '2026-12-10', trains: [run] }),
  };
  const search = createTrainSearch([source], stations);
  await search.search({ date: '2026-12-17', from: 'london', to: 'paris' });
  const [found] = (await search.search({ date: '2026-12-17', from: 'paris', to: 'lille' })).trains;
  expect(found?.leg.calls[1]?.arrival).toBe('2026-12-17T09:30:00+01:00');
});

test('shows a train once when a timetable lists a part of its run as well', async () => {
  const lilleUntil = (departure: string) => call(lille, '2026-12-17T08:40Z', { departure: Date.parse(departure) });
  const [start, end] = [call(paris, '2026-12-17T07:42Z'), call(london, '2026-12-17T10:00Z')];
  const search = searchIn(
    train('9725', call(unknown, '2026-12-17T07:00Z'), start, lilleUntil('2026-12-17T08:50Z'), end),
    { ...train('part', start, lilleUntil('2026-12-17T08:51Z'), end), serviceName: '9725' },
    train('9727', start, lilleUntil('2026-12-17T08:50Z'), end),
  );
  expect(await ids(search('paris', 'london'))).toEqual(['9725', '9727']);
});

test('prefers the timetable that gives the number of a train', async () => {
  // The other timetable has a stop more, and seconds.
  const calls = [
    call(paris, '2026-12-17T08:00Z'),
    call(unknown, '2026-12-17T08:30Z'),
    call(lille, '2026-12-17T09:00:30Z'),
  ];
  const named = (id: string, serviceName: string, ...stops: TimetableCall[]) => ({
    ...train(id, ...stops),
    serviceName,
  });
  const search = searchIn(
    named('a', 'Trenitalia', ...calls),
    named('b', 'Frecciarossa 9281', call(paris, '2026-12-17T08:00Z'), call(lille, '2026-12-17T09:00Z')),
  );
  expect(await ids(search('paris', 'lille'))).toEqual(['b']);
});

test('never takes two different trains for one', async () => {
  const run = (id: string, operator: string, serviceName: string, arrival = '2026-12-17T09:00Z') => ({
    ...train(id, call(paris, '2026-12-17T08:00Z'), call(lille, arrival)),
    operator,
    serviceName,
  });
  const search = searchIn(
    run('no number', 'Trenitalia', 'Trenitalia'),
    run('other operator', 'Italo', 'Italo 8974'),
    run('other time', 'Trenitalia', 'Frecciarossa 1', '2026-12-17T09:01Z'),
    run('number', 'SNCF', 'TER 1'),
    run('other number', 'SNCF', 'TER 2'),
  );
  expect(await ids(search('paris', 'lille'))).toHaveLength(5);
});

test('gives each station its own time, and the date at the departure, across midnight and a time zone', async () => {
  const search = searchIn(
    train('late', call(vigo, '2026-12-17T22:50Z'), call(porto, '2026-12-18T01:10Z')),
    // Friday in Spain, still Thursday in Portugal.
    train('early', call(vigo, '2026-12-17T23:10Z'), call(porto, '2026-12-17T23:55Z')),
    train('back', call(porto, '2026-12-17T23:30Z'), call(vigo, '2026-12-18T01:00Z')),
  );
  const times = async (from: string, to: string, date: string) =>
    (await search(from, to, date)).trains.map(({ id, leg }) => [
      id,
      leg.calls[0]?.departure,
      leg.calls.at(-1)?.arrival,
    ]);
  expect(await times('vigo', 'porto', '2026-12-17')).toEqual([
    ['late', '2026-12-17T23:50:00+01:00', '2026-12-18T01:10:00+00:00'],
  ]);
  expect(await times('vigo', 'porto', '2026-12-18')).toEqual([
    ['early', '2026-12-18T00:10:00+01:00', '2026-12-17T23:55:00+00:00'],
  ]);
  expect(await times('porto', 'vigo', '2026-12-17')).toEqual([
    ['back', '2026-12-17T23:30:00+00:00', '2026-12-18T02:00:00+01:00'],
  ]);
});

test('follows the clocks that change during the night', async () => {
  const search = searchIn(train('night', call(paris, '2026-10-24T20:00Z'), call(london, '2026-10-25T05:00Z')));
  const [found] = (await search('paris', 'london', '2026-10-24')).trains;
  expect(found?.leg.calls[0]?.departure).toBe('2026-10-24T22:00:00+02:00');
  expect(found?.leg.calls[1]?.arrival).toBe('2026-10-25T05:00:00+00:00');
});
