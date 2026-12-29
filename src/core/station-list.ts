import type { Station } from './api.ts';
import type { StationRef } from './journey.ts';

/** A station as a provider lists it. */
export interface ListedStation {
  station: Station;
  /** Other names people may search for, such as translations: "Brussels" for "Bruxelles-Midi". */
  aliases: string[];
  /** The one most people mean by the name of its city. */
  isMain?: boolean;
  /** The 7 digits that identify a station across Europe, when known. Links it to the timetables. */
  uic?: string;
  /** Another code that some timetables use for the same station. */
  otherUic?: string;
}

/** Ports come from our own list, which needs no credit. Saved journeys keep the id, so it must not change. */
export const PORT_ID = 'port:';

export const isPort = ({ id }: StationRef): boolean => id.startsWith(PORT_ID);
