import { createReadStream } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { Unzip, UnzipInflate } from 'fflate';
import type { TimetableSource, TimetableTrain } from '../../core/timetable.ts';
import { createCopiesSource } from '../copies.ts';
import { FEEDS, type Feed, type Train } from './feeds.ts';
import { parseNetex } from './parse.ts';
import { trainsOfDate } from './trains-of-date.ts';

/**
 * How many copies stay in memory: about 40 MB each for Trenitalia, which takes several seconds to read. Two, because
 * a date that the last copy does not cover makes us look in another one.
 */
const KEPT_COPIES = 2;

/** `folders` hold one folder per feed, named after its id. */
export function createNetexSources(folders: string[]): TimetableSource[] {
  return FEEDS.map((feed) => createNetexSource(feed, folders));
}

export function createNetexSource(feed: Feed, folders: string[]): TimetableSource {
  const kept = new Map<string, Promise<Train[]>>();

  function readCopy(file: string): Promise<Train[]> {
    const trains = kept.get(file) ?? readFile(file, feed);
    // Put back at the end, so that the first one is the one to forget.
    kept.delete(file);
    kept.set(file, trains);
    for (const oldest of [...kept.keys()].slice(0, -KEPT_COPIES)) kept.delete(oldest);
    // The cause of a failure may be passing, so the next search tries again.
    trains.catch(() => kept.delete(file));
    return trains;
  }

  return createCopiesSource(
    feed,
    folders,
    async ({ file }, date): Promise<TimetableTrain[] | undefined> => trainsOfDate(await readCopy(file), date, feed),
  );
}

async function readFile(file: string, feed: Feed): Promise<Train[]> {
  const journeys = await parseNetex(file.endsWith('.zip') ? unzip(file) : gunzip(file), feed.describeStop);
  return journeys.flatMap((journey) => feed.toTrains(journey));
}

async function* gunzip(file: string): AsyncGenerator<Uint8Array> {
  const unpacked = createGunzip();
  const source = createReadStream(file).on('error', (error) => unpacked.destroy(error));
  yield* source.pipe(unpacked);
}

/** The archive copies are zip files that hold a single document. */
async function* unzip(file: string): AsyncGenerator<Uint8Array> {
  const pieces: Uint8Array[] = [];
  const archive = new Unzip((entry) => {
    entry.ondata = (error, piece) => {
      if (error) throw error;
      pieces.push(piece);
    };
    entry.start();
  });
  archive.register(UnzipInflate);
  // Small pieces: each one becomes about thirty times larger, and the server answers nothing else meanwhile.
  for await (const packed of createReadStream(file, { highWaterMark: 16 * 1024 })) {
    archive.push(packed);
    yield* pieces.splice(0);
  }
}
