import type { LngLat } from '../../core/journey.ts';
import type { TimetableCall, TimetableStop, TimetableTrain } from '../../core/timetable.ts';
import type { Feed } from './feeds.ts';
import { readTable } from './table.ts';

/** Gives the text of a table such as "trips.txt". Undefined when the feed does not have it. */
export type Tables = (name: string) => string | undefined;

/**
 * A feed can announce a few trains long before the others: SNCF's of August had 11,000 on 11 December, then one a day.
 * A date with a smaller share than this of the trains of the busiest day is not covered.
 */
const MIN_SHARE = 0.1;

/**
 * The trains of a date and of the day before, whose night trains are still running. Undefined when the feed does not
 * cover the date.
 */
export function readTrains(tables: Tables, date: string, feed: Feed): TimetableTrain[] | undefined {
  const table = (name: string) => {
    const text = tables(name);
    if (text === undefined) throw new Error(`The timetable has no ${name}`);
    return text;
  };

  // The other way to say when trains run. No feed we read uses it yet, and ignoring it would hide trains.
  if (tables('calendar.txt') !== undefined) throw new Error('Reading calendar.txt is not supported yet');

  const tripRows = [
    ...readTable(table('trips.txt'), ['trip_id', 'route_id', 'service_id'], ['trip_headsign', 'trip_short_name']),
  ];
  const tripsOfService = new Map<string, number>();
  for (const { service_id } of tripRows) tripsOfService.set(service_id, (tripsOfService.get(service_id) ?? 0) + 1);

  const tripsOfDate = new Map<string, number>();
  const daysOfService = new Map<string, Temporal.PlainDate[]>();
  const day = Temporal.PlainDate.from(date);
  const days = new Map([day.subtract({ days: 1 }), day].map((each) => [each.toString().replaceAll('-', ''), each]));
  for (const row of readTable(table('calendar_dates.txt'), ['service_id', 'date', 'exception_type'])) {
    if (row.exception_type !== '1') continue;
    tripsOfDate.set(row.date, (tripsOfDate.get(row.date) ?? 0) + (tripsOfService.get(row.service_id) ?? 0));
    const running = days.get(row.date);
    if (running) daysOfService.set(row.service_id, [...(daysOfService.get(row.service_id) ?? []), running]);
  }
  const busiest = [...tripsOfDate.values()].reduce((most, count) => Math.max(most, count), 0);
  const count = tripsOfDate.get(date.replaceAll('-', '')) ?? 0;
  if (count === 0 || count < busiest * MIN_SHARE) return undefined;

  const agencies = new Map<string, { name: string; timeZone: string }>();
  for (const row of readTable(table('agency.txt'), ['agency_name', 'agency_timezone'], ['agency_id'])) {
    agencies.set(row.agency_id, { name: row.agency_name, timeZone: row.agency_timezone });
  }
  // All agencies of a feed share one time zone: the times are in it, also at stops in another country.
  const timeZone = agencies.values().next().value?.timeZone;
  if (!timeZone) throw new Error('The timetable has no time zone');
  const agencyOfRoute = new Map<string, string>();
  for (const row of readTable(table('routes.txt'), ['route_id'], ['agency_id'])) {
    agencyOfRoute.set(row.route_id, agencies.get(row.agency_id)?.name ?? '');
  }

  const trips = new Map<string, { row: TripRow; days: Temporal.PlainDate[]; stops: StopTime[] }>();
  for (const row of tripRows) {
    const running = daysOfService.get(row.service_id);
    if (running) trips.set(row.trip_id, { row, days: running, stops: [] });
  }

  for (const row of readTable(
    table('stop_times.txt'),
    ['trip_id', 'arrival_time', 'departure_time', 'stop_id', 'stop_sequence'],
    ['pickup_type', 'drop_off_type'],
  )) {
    trips.get(row.trip_id)?.stops.push(row);
  }

  const stops = readStops(table('stops.txt'), feed);
  const trains: TimetableTrain[] = [];
  for (const { row, days, stops: times } of trips.values()) {
    times.sort((a, b) => Number(a.stop_sequence) - Number(b.stop_sequence));
    const description = feed.describe({
      id: row.trip_id,
      headsign: row.trip_headsign,
      shortName: row.trip_short_name,
      agencyName: agencyOfRoute.get(row.route_id) ?? '',
      firstStopId: times[0]?.stop_id ?? '',
    });
    if (!description) continue;
    for (const serviceDay of days) {
      const start = startOfService(serviceDay, timeZone);
      trains.push({
        id: `${feed.id}/${serviceDay}/${row.trip_id}`,
        ...description,
        calls: times.map((time) => toCall(time, start, stops)),
      });
    }
  }
  return trains;
}

type TripRow = Record<'trip_id' | 'route_id' | 'trip_headsign' | 'trip_short_name', string>;
type StopTime = Record<
  'arrival_time' | 'departure_time' | 'stop_id' | 'stop_sequence' | 'pickup_type' | 'drop_off_type',
  string
>;

function toCall(time: StopTime, start: number, stops: Map<string, TimetableStop>): TimetableCall {
  const stop = stops.get(time.stop_id);
  if (!stop) throw new Error(`The timetable has no stop "${time.stop_id}"`);
  const arrival = toSeconds(time.arrival_time);
  const departure = toSeconds(time.departure_time);
  return {
    stop,
    ...(arrival !== undefined && { arrival: start + arrival * 1000 }),
    ...(departure !== undefined && { departure: start + departure * 1000 }),
    // 1 means "not here". The other values are ways to ask for a stop.
    canBoard: time.pickup_type !== '1',
    canAlight: time.drop_off_type !== '1',
  };
}

function readStops(text: string, feed: Feed): Map<string, TimetableStop> {
  const stops = new Map<string, TimetableStop>();
  for (const row of readTable(text, ['stop_id', 'stop_name', 'stop_lat', 'stop_lon'], ['stop_code'])) {
    const uic = feed.uic?.({ id: row.stop_id, code: row.stop_code });
    const position: LngLat = [Number(row.stop_lon), Number(row.stop_lat)];
    stops.set(row.stop_id, { name: row.stop_name, position, ...(uic && { uic }) });
  }
  return stops;
}

/** GTFS counts time from 12 hours before noon. That is midnight, except on the two days when the clocks change. */
function startOfService(day: Temporal.PlainDate, timeZone: string): number {
  return day.toZonedDateTime({ timeZone, plainTime: '12:00' }).subtract({ hours: 12 }).epochMilliseconds;
}

/** "26:05:00" is five past two in the next night. */
function toSeconds(time: string): number | undefined {
  const [, hours, minutes, seconds] = /^\s*(\d+):(\d\d):(\d\d)$/.exec(time) ?? [];
  return hours === undefined ? undefined : Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
}
