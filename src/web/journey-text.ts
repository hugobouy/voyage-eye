import type { Call, Journey, Provenance } from '../core/journey.ts';

// How a saved journey is put into words.

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

/** "2025-11-03" becomes "3 November 2025". It is a calendar date, so the time zone must not shift it. */
export function formatDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? date : dateFormat.format(parsed);
}

/** The calendar date here, as YYYY-MM-DD. */
export function localDate(now: Date): string {
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
}

export function describeRoute(journey: Journey): string {
  const first = journey.calls.at(0)?.station.name ?? '';
  const last = journey.calls.at(-1)?.station.name ?? '';
  return `${first} to ${last}`;
}

export function describeStops(journey: Journey): string {
  const count = Math.max(0, journey.calls.length - 2);
  if (count === 0) return 'No stops in between';
  return count === 1 ? '1 stop in between' : `${count} stops in between`;
}

/** From "2026-12-17T08:42:00+01:00" to "08:42", as clocks at the station show it. */
const clockTime = (time: string): string => time.slice(11, 16);

/** "10:52 – 12:14", as clocks at each station show it. Says so when they do not show the same time. */
export function describeTimes({ calls }: Journey): string {
  const [first, last] = [calls.at(0), calls.at(-1)];
  const departure = first?.departure ?? '';
  const arrival = last?.arrival ?? '';
  const [leaves, arrives] = [departure.slice(0, 10), arrival.slice(0, 10)];
  // Just after midnight, a train to the west can arrive the day before.
  const day = arrives > leaves ? ' the next day' : arrives < leaves ? ' the day before' : '';
  const zones = first && last && !haveSameTime(first, last, arrival) ? ' (local times)' : '';
  return `${clockTime(departure)} – ${clockTime(arrival)}${day}${zones}`;
}

/** Paris and Madrid have different time zones, but their clocks show the same time. */
function haveSameTime(a: Call, b: Call, time: string): boolean {
  const [clockAtA, clockAtB] = [a, b].map(({ station: { timeZone } }) =>
    new Date(time).toLocaleString('en-GB', { timeZone }),
  );
  return clockAtA === clockAtB;
}

export function countTrains(count: number): string {
  return count === 1 ? '1 train' : `${count} trains`;
}

/** A timetable is a plan: never word it as proof that the train ran. */
export function describeProvenance({ kind, snapshotDate }: Provenance): string {
  const date = snapshotDate ? ` of ${formatDate(snapshotDate)}` : '';
  switch (kind) {
    case 'manual':
      return 'Entered by hand';
    case 'scheduled':
      return `From the timetable${date}: what was planned, not proof that the train ran`;
    case 'observed':
      return `From records${date} of the train running`;
  }
}
