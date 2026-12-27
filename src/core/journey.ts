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
  snapshotDate?: string;
}

export interface Journey {
  mode: 'rail';
  /** Unknown for some journeys entered by hand. */
  operator?: string;
  /** For example "TGV INOUI 6607". */
  serviceName: string;
  /** Local operating day, which is not always the calendar day. */
  serviceDate: string;
  /** In travel order. */
  calls: Call[];
  provenance: Provenance;
}
