// How dates and distances are written, in the app, in the video and in its credits. The user chooses, never the computer:
// the languages below are fixed, so that a project gives the same video everywhere.

export interface TextFormat {
  /** "12 September 2026" or "September 12, 2026" */
  date: 'day-first' | 'month-first';
  distance: 'km' | 'mi';
}

export const DEFAULT_FORMAT: TextFormat = { date: 'day-first', distance: 'km' };

const METRES = { km: 1000, mi: 1609.344 };

const dateFormats = {
  'day-first': new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }),
  'month-first': new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }),
};
const wholeNumber = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });

/** A calendar date, so the time zone must not shift it. */
const toDate = (date: string): Date => new Date(`${date}T00:00:00Z`);

/** "2025-11-03" becomes "3 November 2025". */
export function formatDate(date: string, format: TextFormat): string {
  const parsed = toDate(date);
  return Number.isNaN(parsed.getTime()) ? date : dateFormats[format.date].format(parsed);
}

/** "17 – 18 December 2026", or one date when both are the same. */
export function formatDates(first: string, last: string, format: TextFormat): string {
  if (first === last) return formatDate(first, format);
  return dateFormats[format.date].formatRange(toDate(first), toDate(last));
}

/** "1,234 km" */
export const formatDistance = (metres: number, { distance }: TextFormat): string =>
  `${wholeNumber.format(metres / METRES[distance])} ${distance}`;
