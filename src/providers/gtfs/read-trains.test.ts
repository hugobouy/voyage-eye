import { expect, test } from 'vitest';
import { FEEDS, type Feed } from './feeds.ts';
import { readTrains } from './read-trains.ts';

const feed = (id: string) => FEEDS.find((each) => each.id === id) as Feed;
const sncf = feed('fr-sncf');
const lines = (...rows: string[]) => `${rows.join('\r\n')}\r\n`;

const PARIS = 'StopPoint:OCETGV INOUI-87686006';
const LYON = 'StopPoint:OCETGV INOUI-87723197';

/** One TGV from Paris to Lyon on 11 December 2026, except for what a test says. */
function tables(changes: Record<string, string> = {}) {
  const all: Record<string, string> = {
    'agency.txt': lines('agency_id,agency_name,agency_timezone', '1187,SNCF VOYAGEURS,Europe/Paris'),
    'routes.txt': lines('route_id,agency_id,route_long_name', 'R,1187,"Paris, Lyon"'),
    'trips.txt': lines('route_id,service_id,trip_id,trip_headsign', 'R,S,T,6607'),
    'calendar_dates.txt': lines('service_id,date,exception_type', 'S,20261211,1'),
    'stops.txt': lines(
      'stop_id,stop_name,stop_lat,stop_lon',
      `${PARIS},Paris Hall 1,48.84,2.37`,
      `${LYON},Lyon,45.76,4.86`,
    ),
    'stop_times.txt': lines(
      'trip_id,arrival_time,departure_time,stop_id,stop_sequence,pickup_type,drop_off_type',
      `T,10:56:00,10:56:00,${LYON},1,1,0`,
      `T,09:00:00,09:00:00,${PARIS},0,0,1`,
    ),
    ...changes,
  };
  return (name: string) => all[name];
}
const iso = (time: number | undefined) => new Date(time ?? Number.NaN).toISOString();

test('reads a train, with its stops in order', () => {
  const [train, ...others] = readTrains(tables(), '2026-12-11', sncf) ?? [];
  expect(others).toEqual([]);
  expect(train).toMatchObject({
    id: 'fr-sncf/2026-12-11/T',
    serviceName: 'TGV INOUI 6607',
    operator: 'SNCF Voyageurs',
    calls: [
      { stop: { name: 'Paris Hall 1', position: [2.37, 48.84], uic: '8768600' }, canBoard: true, canAlight: false },
      { stop: { name: 'Lyon', uic: '8772319' }, canBoard: false, canAlight: true },
    ],
  });
  expect(iso(train?.calls[0]?.departure)).toBe('2026-12-11T08:00:00.000Z');
});

test('leaves out coaches, even on a railway route', () => {
  const coach = tables()('stop_times.txt')?.replaceAll('TGV INOUI', 'Car TER') ?? '';
  const stops = tables()('stops.txt')?.replaceAll('TGV INOUI', 'Car TER') ?? '';
  expect(readTrains(tables({ 'stop_times.txt': coach, 'stops.txt': stops }), '2026-12-11', sncf)).toEqual([]);
});

test('includes the night train that left the day before', () => {
  const night = lines(
    'trip_id,arrival_time,departure_time,stop_id,stop_sequence',
    `N,22:00:00,22:00:00,${PARIS},0`,
    `N,26:05:00,26:05:00,${LYON},1`,
  );
  const trains = readTrains(
    tables({
      'trips.txt': lines('route_id,service_id,trip_id,trip_headsign', 'R,S,T,6607', 'R,Y,N,3731'),
      'calendar_dates.txt': lines('service_id,date,exception_type', 'S,20261211,1', 'Y,20261210,1'),
      'stop_times.txt': night,
    }),
    '2026-12-11',
    sncf,
  );
  const train = trains?.find(({ id }) => id === 'fr-sncf/2026-12-10/N');
  expect(iso(train?.calls[1]?.arrival)).toBe('2026-12-11T01:05:00.000Z');
});

test('counts from 12 hours before noon on the night the clocks change', () => {
  const change = lines('service_id,date,exception_type', 'S,20270328,1');
  const [train] = readTrains(tables({ 'calendar_dates.txt': change }), '2027-03-28', sncf) ?? [];
  expect(iso(train?.calls[0]?.departure)).toBe('2027-03-28T07:00:00.000Z'); // 9:00 in Paris, already in summer time
});

test('reads times in the time zone of the feed', () => {
  // Trenitalia France writes its times in UTC.
  const agency = lines('agency_id,agency_name,agency_timezone', '1187,Trenitalia,UTC');
  const [train] = readTrains(tables({ 'agency.txt': agency }), '2026-12-11', feed('fr-trenitalia')) ?? [];
  expect(train?.serviceName).toBe('Trenitalia');
  expect(iso(train?.calls[0]?.departure)).toBe('2026-12-11T09:00:00.000Z');
});

test('does not cover a date without trains, or with only a few announced early', () => {
  expect(readTrains(tables(), '2026-12-13', sncf)).toBeUndefined();

  const trips = Array.from({ length: 20 }, (_, i) => `R,S,T${i},${i}`);
  const early = tables({
    'trips.txt': lines('route_id,service_id,trip_id,trip_headsign', ...trips, 'R,E,T,6607'),
    'calendar_dates.txt': lines('service_id,date,exception_type', 'S,20261211,1', 'E,20261213,1'),
  });
  expect(readTrains(early, '2026-12-13', sncf)).toBeUndefined();
});

test('says what is wrong when the format changes', () => {
  const calendar = lines('service_id,monday');
  expect(() => readTrains(tables({ 'calendar.txt': calendar }), '2026-12-11', sncf)).toThrow('calendar.txt');
  const trips = lines('route_id,trip_id', 'R,T');
  expect(() => readTrains(tables({ 'trips.txt': trips }), '2026-12-11', sncf)).toThrow('service_id');
});
