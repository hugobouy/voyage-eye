import type { Journey, Provenance } from '../core/journey.ts';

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
