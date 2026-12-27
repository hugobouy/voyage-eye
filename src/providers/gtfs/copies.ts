import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

/** One saved copy of a feed. */
export interface Copy {
  file: string;
  /** YYYY-MM-DD, the day it was saved. */
  date: string;
}

/** An older copy is only useful when the newest one stops too early or is damaged, so do not go far back. */
const MAX_EARLIER = 5;

/** Reads <folder>/<date>/<name>.zip in each folder, oldest first. A folder may be missing. */
export async function listCopies(folders: string[]): Promise<Copy[]> {
  const lists = await Promise.all(folders.map(listFolder));
  return lists.flat().sort((a, b) => compare(a.date, b.date) || compare(a.file, b.file));
}

/**
 * The copies to try for a travel date, best first. The last one saved by that day knows the latest changes. A copy
 * saved later has usually forgotten the date, but the first one may still have it.
 */
export function copiesFor(date: string, copies: Copy[]): Copy[] {
  const earlier = copies.filter((copy) => copy.date <= date).reverse();
  const later = copies.filter((copy) => copy.date > date);
  return [...earlier.slice(0, MAX_EARLIER), ...later.slice(0, 1)];
}

async function listFolder(folder: string): Promise<Copy[]> {
  const entries = await readdirIfPresent(folder);
  const days = entries.filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(entry.name));
  const lists = await Promise.all(
    days.map(async ({ name: date }) => {
      const names = await readdir(join(folder, date));
      return names.filter((name) => name.endsWith('.zip')).map((name) => ({ file: join(folder, date, name), date }));
    }),
  );
  return lists.flat();
}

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
