import type { Station } from './api.ts';

/** A station as a provider lists it. */
export interface ListedStation {
  station: Station;
  /** Other names people may search for, such as translations: "Brussels" for "Bruxelles-Midi". */
  aliases: string[];
}
