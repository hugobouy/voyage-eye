import type { Leg, LngLat, Mode, StationRef } from './journey.ts';
import type { LegCourse } from './legs.ts';
import type { PathFailure, ViaPoint } from './path.ts';
import type { MissingTimetable, SavedDays } from './timetable.ts';
import type { VideoOptions } from './video.ts';

// What server and web exchange over HTTP. Described in docs/in-depth/api.md.

/** A railway station, or a ferry port. */
export interface Station extends StationRef {
  /** ISO 3166-1 alpha-2, for example "FR". */
  country: string;
}

/** A leg typed in by the user: the first one of a new journey, one more, or one that replaces another. */
export interface NewLeg {
  /** "rail" when missing. */
  mode?: Mode;
  /** YYYY-MM-DD, local date of departure. */
  serviceDate: string;
  serviceName: string;
  operator?: string;
  /** In travel order, departure and arrival included. */
  stationIds: string[];
}

export interface TrainQuery {
  /** YYYY-MM-DD, local date of departure at `from`. */
  date: string;
  /** Station ids. */
  from: string;
  to: string;
}

export interface TrainSearchResult {
  /** By time of departure. */
  trains: FoundTrain[];
  /** Every timetable we know, also those that could not be searched. */
  timetables: SearchedTimetable[];
}

/** The stops of the trains of a search where our data has no railway. A train that stops at one of them has no route. */
export interface StopsWithoutTrack {
  stationIds: string[];
}

export interface FoundTrain {
  id: string;
  /** Only the part between the two stations. */
  leg: Leg;
}

export interface SearchedTimetable {
  /** For example "SNCF". */
  name: string;
  /** The credit its licence requires. */
  credit: string;
  /** YYYY-MM-DD, the day it was saved. Missing when no saved copy covers the date: its trains were not searched. */
  snapshotDate?: string;
}

/** What the app covers in general, and what this computer has of it. */
export interface Coverage {
  /** Those with the most first: with a timetable of their own, then with known gaps, then with railways. */
  countries: CountryCoverage[];
  timetables: CoveredTimetable[];
  /** False when the railways were never prepared on this computer: no train has a route. */
  hasRailNetwork: boolean;
}

export interface CountryCoverage {
  /** ISO 3166-1 alpha-2 */
  country: string;
  /** Names of the timetables with trains inside the country. */
  domestic: string[];
  /** Names of those that have, but for a few, only its trains from or to another country. */
  international: string[];
  missing: Omit<MissingTimetable, 'country'>[];
  /** Whether the railways the app can prepare include this country, or only the regions in `railwaysOnlyIn`. */
  hasRailways: boolean;
  /** For example "North Rhine-Westphalia". Empty for the whole country, and for none of it. */
  railwaysOnlyIn: string[];
}

export interface CoveredTimetable {
  /** For example "SNCF". */
  name: string;
  /** Missing without any copy on this computer. */
  saved?: SavedDays;
}

/** A train chosen from a search. The search is repeated, so that the leg comes from the timetable itself. */
export interface NewTrainLeg extends TrainQuery {
  trainId: string;
}

export interface SavedLeg extends Leg {
  /** Unique, and stays the same once saved. */
  id: string;
  /** Points added by the user to correct the route, in travel order. */
  via: ViaPoint[];
  /** For the list of journeys, which cannot wait for the route. Missing until the route was found as the leg is now. */
  sketch?: LegSketch;
}

/** What is saved of the route of a leg. Only the server writes it, when it has found the route. */
export interface LegSketch {
  /** Stands for the stations and via points of the leg when the route was found. Only the server uses it. */
  madeFor: string;
  /** In travel order, 60 points at most. */
  line: LngLat[];
  /** Metres, of the whole route and not of this line. */
  distance: number;
  /** As in `Path`. */
  isIndicative?: boolean;
}

export interface SavedJourney {
  id: string;
  /** In travel order. Never empty. */
  legs: SavedLeg[];
  /** Missing as long as the user has chosen nothing. */
  video?: VideoOptions;
}

/** By date of the first leg, or in the order they were added. The latest is first in both. */
export const JOURNEY_SORTS = ['date', 'added'] as const;
export type JourneySort = (typeof JOURNEY_SORTS)[number];

/** All legs of a journey in their new order, each exactly once. */
export interface NewLegOrder {
  legIds: string[];
}

/** Replaces all via points of a leg. */
export interface NewViaPoints {
  via: ViaPoint[];
  /** What the points were placed for. Refused when the leg has changed since, for example in another tab. */
  course: LegCourse;
}

export type ApiErrorCode =
  | 'invalid-request'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'path-not-found'
  | 'stations-unavailable'
  | 'rail-network-unavailable'
  | 'internal';

export interface ApiError {
  error: {
    code: ApiErrorCode;
    /** In English, for developers. The page writes its own messages from the code. */
    message: string;
    /** The field of the request at fault, for example "serviceDate". */
    field?: string;
    /** Only with "path-not-found": which stop or via point is at fault. */
    failure?: PathFailure;
    /** Only for a file of journeys: the position of the one at fault, from 1. */
    journey?: number;
  };
}
