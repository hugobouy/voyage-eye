export type LngLat = [lng: number, lat: number];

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
  /** "manual" for journeys entered by hand. */
  sourceId: string;
  /** YYYY-MM-DD, the day the timetable was saved. */
  snapshotDate?: string;
  /** What the licence of the source asks to write: who, licence and address. */
  credit?: string;
}

export interface Journey {
  mode: 'rail';
  /** Unknown for some journeys entered by hand. */
  operator?: string;
  /** For example "TGV INOUI 6607". */
  serviceName: string;
  /** YYYY-MM-DD, local date of departure. After midnight it is not the operating day of the timetable. */
  serviceDate: string;
  /** In travel order. */
  calls: Call[];
  provenance: Provenance;
}
