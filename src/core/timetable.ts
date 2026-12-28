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
  /** The timetable to use for a date, as YYYY-MM-DD. Undefined when no saved copy covers it. */
  load(date: string): Promise<Timetable | undefined>;
}
