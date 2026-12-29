import type { LngLat } from './journey.ts';

// What a timetable provider gives to the server. Trains are complete here: the server cuts the part travelled.

export interface TimetableStop {
  name: string;
  position: LngLat;
  /** The 7 digits that identify a station across Europe, when the timetable has them. */
  uic?: string;
}

export interface TimetableCall {
  stop: TimetableStop;
  /** Milliseconds since 1970, like `Date.now()`. */
  arrival?: number;
  departure?: number;
  canBoard: boolean;
  canAlight: boolean;
}

export interface TimetableTrain {
  /** Stays the same as long as the same copy of the timetable is read. */
  id: string;
  serviceName: string;
  operator?: string;
  /** In travel order. */
  calls: TimetableCall[];
}

export interface Timetable {
  /** YYYY-MM-DD, the day this copy was saved. */
  snapshotDate: string;
  /** Only when this copy needs other words than its source, because it was published somewhere else. */
  credits?: Pick<TimetableSource, 'credit' | 'shortCredit'>;
  /** Includes the trains of the day before, because some are still running after midnight. */
  trains: TimetableTrain[];
}

export interface TimetableSource {
  id: string;
  /** For the user, for example "SNCF". */
  name: string;
  /** The credit its licence requires: who, licence and address. */
  credit: string;
  /** What must still be written next to a link to the full credits, `docs/credits.md`. Left out when that is all of `credit`. */
  shortCredit?: string;
  /** Where it has trains that stay in the country, as ISO 3166-1 alpha-2. Perhaps not all of them. */
  domesticIn: string[];
  /** Other countries where its trains stop: nearly all of them come from another country or go to one. */
  internationalIn: string[];
  /** The timetable to use for a date, as YYYY-MM-DD. Undefined when no saved copy covers it. */
  load(date: string): Promise<Timetable | undefined>;
  /** Undefined without any saved copy. Reads no copy, so it says nothing about the days between. */
  savedDays(): Promise<SavedDays | undefined>;
}

/** The first and the last day a copy was saved, as YYYY-MM-DD. */
export interface SavedDays {
  first: string;
  last: string;
}

/** Trains that are in none of our timetables. */
export interface MissingTimetable {
  /** ISO 3166-1 alpha-2 */
  country: string;
  /** For the user, for example "Iryo". */
  name: string;
  /** For the user: the end of a sentence. */
  reason: string;
}
