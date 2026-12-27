import type { Journey, StationRef } from './journey.ts';
import type { PathFailure, ViaPoint } from './path.ts';

// What server and web exchange over HTTP. Described in docs/api.md.

export interface Station extends StationRef {
  /** ISO 3166-1 alpha-2, for example "FR". */
  country: string;
}

/** A journey typed in by the user. */
export interface NewJourney {
  /** YYYY-MM-DD, local date of departure. */
  serviceDate: string;
  serviceName: string;
  operator?: string;
  /** In travel order, departure and arrival included. */
  stationIds: string[];
}

export interface SavedJourney extends Journey {
  id: string;
  /** Points added by the user to correct the route, in travel order. */
  via: ViaPoint[];
}

/** Replaces all via points of a journey. */
export interface NewViaPoints {
  via: ViaPoint[];
}

export type ApiErrorCode =
  | 'invalid-request'
  | 'forbidden'
  | 'not-found'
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
  };
}
