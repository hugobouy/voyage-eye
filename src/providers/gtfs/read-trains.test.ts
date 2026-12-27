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

test('knows the high-speed stations that Trenitalia France put in town', () => {
  const uic = feed('fr-trenitalia').uic;
  expect(uic?.({ id: '10015', code: '' })).toBe('8731901');
  expect(uic?.({ id: '10007', code: '' })).toBeUndefined();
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

const WEEK = 'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date';
const without = (missing: string, changes: Record<string, string>) => (name: string) =>
  name === missing ? undefined : tables(changes)(name);

test('reads a calendar of weekdays, from its first to its last day', () => {
  // Thursdays and Fridays, from Friday 11 to Thursday 24 December.
  const calendar = { 'calendar.txt': lines(WEEK, 'S,0,0,0,1,1,0,0,20261211,20261224') };
  const runs = (date: string) =>
    readTrains(without('calendar_dates.txt', calendar), date, sncf)?.some(({ id }) => id === `fr-sncf/${date}/T`) ??
    false;
  expect(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-17', '2026-12-24', '2026-12-25'].map(runs)).toEqual([
    false,
    true,
    false,
    true,
    true,
    false,
  ]);
});

test('adds and removes single days from a calendar of weekdays', () => {
  const both = tables({
    'calendar.txt': lines(WEEK, 'S,0,0,0,0,1,0,0,20261204,20261225'),
    'calendar_dates.txt': lines('service_id,date,exception_type', 'S,20261211,2', 'S,20261213,1'),
  });
  expect(readTrains(both, '2026-12-11', sncf)).toBeUndefined();
  expect(readTrains(both, '2026-12-13', sncf)?.map(({ id }) => id)).toEqual(['fr-sncf/2026-12-13/T']);
  expect(readTrains(both, '2026-12-18', sncf)?.map(({ id }) => id)).toEqual(['fr-sncf/2026-12-18/T']);
});

test('does not cover a date with only a few trains of a calendar that lasts for years', () => {
  const trips = Array.from({ length: 20 }, (_, i) => `R,S,T${i},${i}`);
  const early = tables({
    'trips.txt': lines('route_id,service_id,trip_id,trip_headsign', ...trips, 'R,E,T,6607'),
    'calendar.txt': lines(WEEK, 'S,1,1,1,1,1,1,1,20261201,20261231', 'E,1,1,1,1,1,1,1,20261201,20991231'),
    // Removing every train of the second week leaves that day empty.
    'calendar_dates.txt': lines('service_id,date,exception_type', 'S,20261214,2', 'E,20261214,2'),
  });
  expect(readTrains(early, '2026-12-11', sncf)).toBeDefined();
  expect(readTrains(early, '2026-12-14', sncf)).toBeUndefined();
  expect(readTrains(early, '2027-06-01', sncf)).toBeUndefined();
});

/** A Renfe train from Madrid to Marseille, filled up with spaces like the real file. */
function renfe(routeName: string, number: string) {
  const padded = (...rows: string[]) => lines(...rows.map((row) => row.padEnd(120)));
  return tables({
    'agency.txt': padded('agency_id,agency_name,agency_timezone', '1071,RENFE OPERADORA,Europe/Madrid'),
    'routes.txt': padded('route_id,agency_id,route_short_name', `R,1071,${routeName}`),
    'trips.txt': padded('route_id,service_id,trip_id,trip_headsign,trip_short_name', `R,S,T,,${number}`),
    'stops.txt': padded(
      'stop_id,stop_name,stop_lat,stop_lon',
      '60000,Madrid-Puerta de Atocha,40.40,-3.69',
      '87089,Marseille St Charles,43.30,5.38',
      '94346,Porto Campanha,41.14,-8.58',
    ),
    'stop_times.txt': padded(
      'trip_id,arrival_time,departure_time,stop_id,stop_sequence,pickup_type,drop_off_type',
      'T,8:30:00,8:30:00,60000,01,0,1',
      'T,16:30:00,16:30:00,87089,02,0,0',
      'T,24:10:00,24:10:00,94346,03,1,0',
    ),
  });
}

test('names Renfe trains as on the ticket', () => {
  const name = (routeName: string, number: string) =>
    readTrains(renfe(routeName, number), '2026-12-11', feed('es-renfe'))?.[0]?.serviceName;
  expect(name('AVE', '03142')).toBe('AVE 3142');
  expect(name('AVLO', '06350')).toBe('AVLO 6350');
  expect(name('AVE Euromed', '01071')).toBe('Euromed 1071');
  expect(name('AVANT EXP', '35869')).toBe('Avant 35869');
});

test('names Renfe trains the same way in copies from before December 2026', () => {
  const trains = (routeName: string) => readTrains(renfe(routeName, '03142'), '2026-12-11', feed('es-renfe'));
  expect(trains('ALVIA')?.[0]?.serviceName).toBe('Alvia 3142');
  expect(trains('AVE INT')?.[0]?.serviceName).toBe('AVE 3142');
  expect(trains('REG.EXP.')?.[0]?.serviceName).toBe('Regional Exprés 3142');
  expect(trains('Bus')).toEqual([]);
});

test('gives a Renfe stop its UIC code only in Spain', () => {
  const [train] = readTrains(renfe('AVE', '09725'), '2026-12-11', feed('eu-renfe-international')) ?? [];
  expect(train?.calls.map(({ stop }) => stop.uic)).toEqual(['7160000', undefined, undefined]);
  expect(iso(train?.calls[0]?.departure)).toBe('2026-12-11T07:30:00.000Z');
  expect(iso(train?.calls[2]?.arrival)).toBe('2026-12-11T23:10:00.000Z');
});

test('says what is wrong when the format changes', () => {
  const calendar = lines('service_id,monday');
  expect(() => readTrains(tables({ 'calendar.txt': calendar }), '2026-12-11', sncf)).toThrow('start_date');
  expect(() => readTrains(without('calendar_dates.txt', {}), '2026-12-11', sncf)).toThrow('calendar_dates.txt');
  const trips = lines('route_id,trip_id', 'R,T');
  expect(() => readTrains(tables({ 'trips.txt': trips }), '2026-12-11', sncf)).toThrow('service_id');
});
