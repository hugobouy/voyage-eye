import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import type { Timetable, TimetableSource } from '../../core/timetable.ts';
import { type Copy, copiesFor, listCopies } from './copies.ts';
import { FEEDS, type Feed } from './feeds.ts';
import { readTrains } from './read-trains.ts';

/** `folders` hold one folder per feed, named after its id. */
export function createGtfsSources(folders: string[]): TimetableSource[] {
  return FEEDS.map((feed) => createGtfsSource(feed, folders));
}

export function createGtfsSource(feed: Feed, folders: string[]): TimetableSource {
  // Reading the largest feed takes more than a second, and people try several stations on the same date.
  let last: { key: string; timetable: Promise<Timetable | undefined> } | undefined;

  async function read(copies: Copy[], date: string, key: string): Promise<Timetable | undefined> {
    for (const copy of copies) {
      try {
        const trains = readTrains(openArchive(await readFile(copy.file)), date, feed);
        if (trains) return { snapshotDate: copy.date, trains };
      } catch (error) {
        console.error(`The timetable ${copy.file} could not be read:`, error);
        // The cause may be passing, so the next search tries again.
        if (last?.key === key) last = undefined;
      }
    }
    return undefined;
  }

  return {
    id: feed.id,
    name: feed.name,
    credit: feed.credit,
    async load(date) {
      const copies = copiesFor(date, await listCopies(folders.map((folder) => join(folder, feed.id))));
      const key = [date, ...copies.map(({ file }) => file)].join('\n');
      if (last?.key !== key) last = { key, timetable: read(copies, date, key) };
      return last.timetable;
    },
  };
}

/** Unpacks each table when it is asked for: the largest one is not needed when the feed does not cover the date. */
function openArchive(archive: Uint8Array): (name: string) => string | undefined {
  return (name) => {
    const table = unzipSync(archive, { filter: (file) => file.name === name })[name];
    return table && new TextDecoder().decode(table);
  };
}
