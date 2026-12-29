import type { SavedJourney } from './api.ts';

// The file a user saves all journeys to, as a backup or to move them to another computer.

export const JOURNEYS_FILE_FORMAT = 'voyage-eye-journeys';

/**
 * Add 1 whenever a saved journey gets something new: older versions of the app then refuse the file, instead of losing it
 * without a word. Files of all versions before must still be read.
 */
export const JOURNEYS_FILE_VERSION = 1;

/**
 * Enough for thousands of journeys, which take a few KB each. There must be a limit, because the server reads the whole
 * file in memory.
 */
export const MAX_JOURNEYS_FILE_BYTES = 20 * 1024 * 1024;

export interface JourneysFile {
  format: typeof JOURNEYS_FILE_FORMAT;
  version: number;
  /** In the order they were added. */
  journeys: SavedJourney[];
}

/** What became of the journeys of a file. */
export interface AddedJourneys {
  added: number;
  /** Not changed. */
  alreadyThere: number;
}
