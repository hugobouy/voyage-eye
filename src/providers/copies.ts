import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import type { Timetable, TimetableSource, TimetableTrain } from '../core/timetable.ts';

// The saved copies of a timetable, whatever its format, and which one to use for a date. Shared by the providers.

/** One saved copy of a feed. */
export interface Copy {
  file: string;
  /** YYYY-MM-DD, the day it was saved. */
  date: string;
  /** Saved by `scripts/archive.mjs`, from the Transitous archive. Otherwise it comes from the operator. */
  isFromArchive: boolean;
}

/** What a feed says about itself. */
type About = Omit<TimetableSource, 'load' | 'savedDays'> & {
  /** For the copies of the archive, when they were not published at the same place as ours. */
  archiveCredits?: Timetable['credits'];
};

/** An older copy is only useful when the newest one stops too early or is damaged, so do not go far back. */
const MAX_EARLIER = 5;

/**
 * A feed can announce a few trains long before the others. A date with a smaller share than this of the trains of the
 * busiest day is not covered.
 */
const MIN_SHARE = 0.1;

/**
 * A timetable read from saved copies. `folders` hold one folder per feed, named after its id. `read` gives the trains
 * of a date, or undefined when the copy does not cover it.
 */
export function createCopiesSource(
  { id, name, credit, shortCredit, archiveCredits, domesticIn, internationalIn }: About,
  folders: string[],
  read: (copy: Copy, date: string) => Promise<TimetableTrain[] | undefined>,
): TimetableSource {
  // Reading the largest feeds takes more than a second, and people try several stations on the same date.
  let last: { key: string; timetable: Promise<Timetable | undefined> } | undefined;

  async function readFirst(copies: Copy[], date: string, key: string): Promise<Timetable | undefined> {
    for (const copy of copies) {
      try {
        const trains = await read(copy, date);
        const credits = copy.isFromArchive ? archiveCredits : undefined;
        if (trains) return { snapshotDate: copy.date, ...(credits && { credits }), trains };
      } catch (error) {
        console.error(`The timetable ${copy.file} could not be read:`, error);
        // The cause may be passing, so the next search tries again.
        if (last?.key === key) last = undefined;
      }
    }
    return undefined;
  }

  const list = () => listCopies(folders.map((folder) => join(folder, id)));

  return {
    id,
    name,
    credit,
    ...(shortCredit && { shortCredit }),
    domesticIn,
    internationalIn,
    async load(date) {
      const copies = copiesFor(date, await list());
      const key = [date, ...copies.map(({ file }) => file)].join('\n');
      if (last?.key !== key) last = { key, timetable: readFirst(copies, date, key) };
      return last.timetable;
    },
    async savedDays() {
      const copies = await list();
      const [first, last] = [copies.at(0), copies.at(-1)];
      return first && last && { first: first.date, last: last.date };
    },
  };
}

/** From the number of trains on the date and on the busiest day. */
export function isCovered(count: number, busiest: number): boolean {
  return count > 0 && count >= busiest * MIN_SHARE;
}

/**
 * Reads <folder>/<date>/<name>.zip or .gz in each folder, oldest first. A folder may be missing. The folder of a feed is in
 * `snapshots` or in `archive`.
 */
async function listCopies(folders: string[]): Promise<Copy[]> {
  const lists = await Promise.all(folders.map(listFolder));
  return lists.flat().sort((a, b) => compare(a.date, b.date) || compare(a.file, b.file));
}

/**
 * The copies to try for a travel date, best first. The last one saved by that day knows the latest changes. A copy
 * saved later has usually forgotten the date, but the first one may still have it.
 */
function copiesFor(date: string, copies: Copy[]): Copy[] {
  const earlier = copies.filter((copy) => copy.date <= date).reverse();
  const later = copies.filter((copy) => copy.date > date);
  return [...earlier.slice(0, MAX_EARLIER), ...later.slice(0, 1)];
}

async function listFolder(folder: string): Promise<Copy[]> {
  const isFromArchive = basename(dirname(folder)) === 'archive';
  const entries = await readdirIfPresent(folder);
  const days = entries.filter((entry) => entry.isDirectory() && isDate(entry.name));
  const lists = await Promise.all(
    days.map(async ({ name: date }) => {
      const names = await readdir(join(folder, date));
      return names
        .filter((name) => /\.(zip|gz)$/.test(name))
        .map((name) => ({
          file: join(folder, date, name),
          date,
          isFromArchive,
        }));
    }),
  );
  return lists.flat();
}

/** Written as YYYY-MM-DD, and in the calendar. */
const isDate = (name: string) => /^\d{4}-\d{2}-\d{2}$/.test(name) && !!new Date(name).toJSON()?.startsWith(name);

async function readdirIfPresent(folder: string): Promise<Dirent[]> {
  try {
    return await readdir(folder, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
