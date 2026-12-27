import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import type { TimetableSource } from '../../core/timetable.ts';
import { createCopiesSource } from '../copies.ts';
import { FEEDS, type Feed } from './feeds.ts';
import { readTrains } from './read-trains.ts';

/** `folders` hold one folder per feed, named after its id. */
export function createGtfsSources(folders: string[]): TimetableSource[] {
  return FEEDS.map((feed) => createGtfsSource(feed, folders));
}

export function createGtfsSource(feed: Feed, folders: string[]): TimetableSource {
  return createCopiesSource(feed, folders, async ({ file }, date) =>
    readTrains(openArchive(await readFile(file)), date, feed),
  );
}

/** Unpacks each table when it is asked for: the largest one is not needed when the feed does not cover the date. */
function openArchive(archive: Uint8Array): (name: string) => string | undefined {
  return (name) => {
    const table = unzipSync(archive, { filter: (file) => file.name === name })[name];
    return table && new TextDecoder().decode(table);
  };
}
