export type LngLat = [lng: number, lat: number];

/** Types of transport. */
export const MODES = ['rail', 'ferry', 'bus'] as const;
export type Mode = (typeof MODES)[number];

export interface StationRef {
  id: string;
  name: string;
  position: LngLat;
  /** IANA name, for example "Europe/Paris". */
  timeZone: string;
}

export interface Call {
  station: StationRef;
  /** ISO 8601 with offset. */
  arrival?: string;
  /** ISO 8601 with offset. */
  departure?: string;
}

export interface Provenance {
  kind: 'scheduled' | 'observed' | 'manual';
  /** "manual" for legs entered by hand. */
  sourceId: string;
  /** YYYY-MM-DD, the day the timetable was saved. */
  snapshotDate?: string;
  /** What the licence of the source asks to write: who, licence and address. */
  credit?: string;
}

/** One ride, in one train, ferry or bus. */
export interface Leg {
  mode: Mode;
  /** Unknown for some legs entered by hand. */
  operator?: string;
  /** For example "TGV INOUI 6607", or the name of a ship. */
  serviceName: string;
  /** YYYY-MM-DD, local date of departure. After midnight it is not the operating day of the timetable. */
  serviceDate: string;
  /** In travel order. */
  calls: Call[];
  provenance: Provenance;
}

export interface Journey {
  /** In travel order. Never empty. */
  legs: Leg[];
}

/**
 * For code that only knows journeys of one leg. Each call is a place to change for journeys of several legs
 * (docs/phase-3.md): this function goes away with the last one.
 */
export function firstLeg<T>({ legs }: { legs: T[] }): T {
  const [leg] = legs;
  if (!leg) throw new RangeError('A journey has at least one leg');
  return leg;
}
