import type { Tables } from './read-trains.ts';
import { readTable } from './table.ts';

/** When a group of trips runs, in days since 1970. A feed can say it in two tables, and use one or both of them. */
export interface Services {
  isRunning(serviceId: string, day: number): boolean;
  /** How many trips run on a day. */
  tripsOn(day: number): number;
  /** The number of trips on the day that has the most. */
  busiest: number;
}

interface Period {
  start: number;
  end: number;
  /** From Monday to Sunday. */
  weekdays: boolean[];
}

const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;

/** `days` are those `isRunning` can be asked about: a feed may have hundreds of thousands of single days. */
export function readServices(tables: Tables, tripsOfService: Map<string, number>, days: number[]): Services {
  const calendar = tables('calendar.txt');
  const calendarDates = tables('calendar_dates.txt');
  if (calendar === undefined && calendarDates === undefined) {
    throw new Error('The timetable has no calendar.txt and no calendar_dates.txt');
  }

  const periods = new Map<string, Period>();
  for (const row of readTable(calendar ?? '', ['service_id', 'start_date', 'end_date', ...WEEKDAYS])) {
    periods.set(row.service_id, {
      start: toDay(row.start_date),
      end: toDay(row.end_date),
      weekdays: WEEKDAYS.map((name) => row[name] === '1'),
    });
  }
  const isUsual = (serviceId: string, day: number) => {
    const period = periods.get(serviceId);
    return period !== undefined && period.start <= day && day <= period.end && period.weekdays[weekday(day)] === true;
  };

  const trips = countTrips(periods, tripsOfService);
  const exceptions = new Map(days.map((day) => [day, new Map<string, boolean>()]));
  for (const row of readTable(calendarDates ?? '', ['service_id', 'date', 'exception_type'])) {
    const day = toDay(row.date);
    const isAdded = row.exception_type === '1';
    exceptions.get(day)?.set(row.service_id, isAdded);
    // Adding a day that already has the service, or removing one that does not, changes nothing.
    if (isAdded === isUsual(row.service_id, day)) continue;
    const change = tripsOfService.get(row.service_id) ?? 0;
    trips.set(day, (trips.get(day) ?? 0) + (isAdded ? change : -change));
  }

  return {
    isRunning: (serviceId, day) => exceptions.get(day)?.get(serviceId) ?? isUsual(serviceId, day),
    tripsOn: (day) => trips.get(day) ?? 0,
    busiest: [...trips.values()].reduce((most, count) => Math.max(most, count), 0),
  };
}

/**
 * The trips of each day, without the exceptions. Each day has those of the same weekday a week before, plus what starts
 * and minus what ends: going through all days of every service would be slow when they run for years.
 */
function countTrips(periods: Map<string, Period>, tripsOfService: Map<string, number>): Map<number, number> {
  const changes = new Map<number, number>();
  const change = (day: number, count: number) => changes.set(day, (changes.get(day) ?? 0) + count);
  let firstDay = Number.POSITIVE_INFINITY;
  let lastDay = Number.NEGATIVE_INFINITY;
  for (const [serviceId, { start, end, weekdays }] of periods) {
    const count = tripsOfService.get(serviceId) ?? 0;
    for (let first = start; first < start + 7 && first <= end; first++) {
      if (!weekdays[weekday(first)]) continue;
      change(first, count);
      change(first + 7 * (Math.floor((end - first) / 7) + 1), -count);
      firstDay = Math.min(firstDay, first);
      lastDay = Math.max(lastDay, end);
    }
  }
  const trips = new Map<number, number>();
  for (let day = firstDay; day <= lastDay; day++) trips.set(day, (trips.get(day - 7) ?? 0) + (changes.get(day) ?? 0));
  return trips;
}

/** From "20261211". */
function toDay(date: string): number {
  const [, year, month, day] = /^(\d{4})(\d\d)(\d\d)$/.exec(date) ?? [];
  if (!year) throw new Error(`The timetable has a date "${date}"`);
  return Date.UTC(Number(year), Number(month) - 1, Number(day)) / 86_400_000;
}

/** 0 is Monday. 1 January 1970 was a Thursday. */
function weekday(day: number): number {
  return (((day + 3) % 7) + 7) % 7;
}
