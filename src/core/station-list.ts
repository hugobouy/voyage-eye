import type { Station } from './api.ts';

/** A station as a provider lists it. */
export interface ListedStation {
  station: Station;
  /** Other names people may search for, such as translations: "Brussels" for "Bruxelles-Midi". */
  aliases: string[];
  /** The 7 digits that identify a station across Europe, when known. Links it to the timetables. */
  uic?: string;
  /** Another code that some timetables use for the same station. */
  otherUic?: string;
}
