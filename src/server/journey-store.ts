import { randomUUID } from 'node:crypto';
import { closeSync, openSync, rmSync } from 'node:fs';
import { format, parse } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { JourneySort, SavedJourney, SavedLeg } from '../core/api.ts';
import type { Journey, Leg } from '../core/journey.ts';
import type { ViaPoint } from '../core/path.ts';
import { type VideoOptions, withoutOldNames } from '../core/video.ts';
import { newLeg } from './legs.ts';
import { withoutOldSketch } from './sketch.ts';

export interface JourneyStore {
  /** Gives an id to the journey and to each of its legs. */
  add(journey: Journey): SavedJourney;
  /**
   * Adds journeys saved before, with their ids, the last one as the most recent. All of them or, when one fails, none. One
   * whose id is already there is left out, and the journey there does not change. Gives how many were added.
   */
  addSaved(journeys: SavedJourney[]): number;
  /** By date: latest date of the first leg first, and among those the last one added. */
  list(sort?: JourneySort): SavedJourney[];
  get(id: string): SavedJourney | undefined;
  /**
   * Replaces the legs by what `change` makes of them, without anything else being saved in between. Undefined when there
   * is no such journey. Nothing is saved when `change` gives undefined or throws. The options of the video stay, except
   * the name of an end of the journey that is now at another station. So does the sketch of each leg, except when it now
   * goes another way.
   */
  change(id: string, change: (legs: SavedLeg[]) => SavedLeg[] | undefined): SavedJourney | undefined;
  /** Replaces all options of the video, without a name written for another station than the journey has now. */
  setVideo(id: string, video: VideoOptions): SavedJourney | undefined;
  /** False when there is no such journey. */
  remove(id: string): boolean;
  close(): void;
}

/** Which version wrote the file. 0 is a new file, and 1 is from before journeys had legs. */
const VERSION = 2;

/** Keeps journeys in an SQLite file, or in memory with ":memory:". Converts a file of an older version. */
export function openJourneyStore(file: string): JourneyStore {
  const db = new DatabaseSync(file);
  try {
    prepareFile(db, file);
  } catch (error) {
    db.close();
    throw error;
  }

  const insert = db.prepare('INSERT INTO journeys (id, service_date, journey) VALUES (?, ?, ?)');
  const insertIfNew = db.prepare(
    'INSERT INTO journeys (id, service_date, journey) VALUES (?, ?, ?) ON CONFLICT (id) DO NOTHING',
  );
  const selectSorted = {
    date: db.prepare('SELECT id, journey FROM journeys ORDER BY service_date DESC, rowid DESC'),
    // Rows are numbered as they are added.
    added: db.prepare('SELECT id, journey FROM journeys ORDER BY rowid DESC'),
  };
  const selectOne = db.prepare('SELECT id, journey FROM journeys WHERE id = ?');
  const update = db.prepare('UPDATE journeys SET service_date = ?, journey = ? WHERE id = ?');
  const deleteOne = db.prepare('DELETE FROM journeys WHERE id = ?');
  const read = (row: Record<string, unknown>): SavedJourney => {
    const { legs, ...others } = JSON.parse(String(row.journey)) as Omit<SavedJourney, 'id'>;
    // Checked here too: an older version of the app does not know sketches, and keeps one when it changes via points.
    return { id: String(row.id), ...others, legs: legs.map(withoutOldSketch) };
  };
  const get = (id: string) => {
    const row = selectOne.get(id);
    return row && read(row);
  };
  /** The date has its own column, to sort the list. */
  const dateOf = ([first]: SavedLeg[]) => {
    if (!first) throw new RangeError('A journey has at least one leg');
    return first.serviceDate;
  };

  /** The only way a saved journey changes, so that nothing of it is ever lost or left outdated. */
  const change = (id: string, changeContent: (journey: SavedJourney) => Partial<SavedJourney> | undefined) =>
    inTransaction(db, () => {
      const journey = get(id);
      const changes = journey && changeContent(journey);
      if (!changes) return undefined;
      const { id: _, video, ...content } = { ...journey, ...changes };
      const legs = content.legs.map(withoutOldSketch);
      const saved = { ...content, legs, ...(video && { video: withoutOldNames(video, legs) }) };
      update.run(dateOf(saved.legs), JSON.stringify(saved), id);
      return { id, ...saved };
    });

  return {
    add(journey) {
      const id = randomUUID();
      const legs = journey.legs.map(newLeg);
      insert.run(id, dateOf(legs), JSON.stringify({ legs }));
      return { id, legs };
    },
    addSaved: (journeys) =>
      inTransaction(db, () => {
        let added = 0;
        for (const { id, ...content } of journeys) {
          added += Number(insertIfNew.run(id, dateOf(content.legs), JSON.stringify(content)).changes);
        }
        return added;
      }),
    list: (sort = 'date') => selectSorted[sort].all().map(read),
    get,
    change: (id, changeLegs) =>
      change(id, (journey) => {
        const legs = changeLegs(journey.legs);
        return legs && { legs };
      }),
    setVideo: (id, video) => change(id, () => ({ video })),
    remove: (id) => deleteOne.run(id).changes > 0,
    close: () => db.close(),
  };
}

function prepareFile(db: DatabaseSync, file: string) {
  const version = versionOf(db);
  if (version > VERSION) throw new Error('The journeys were saved by a newer version of Voyage Eye');
  if (version === 1) {
    const copy = saveCopy(db, file);
    try {
      convertToLegs(db);
    } catch (cause) {
      const failed = `The journeys in ${file} could not be converted`;
      if (!isStillVersion1(db)) throw new Error(`${failed}. Their copy is ${copy}. ${reasonOf(cause)}`, { cause });
      removeCopy(copy);
      throw new Error(`${failed}. The file has not changed. ${reasonOf(cause)}`, { cause });
    }
  }
  if (version === VERSION) {
    try {
      convertToLegs(db);
    } catch (cause) {
      throw new Error(`Some journeys in ${file} could not be converted. ${reasonOf(cause)}`, { cause });
    }
  }
  if (version === 0) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS journeys (
        id TEXT PRIMARY KEY,
        service_date TEXT NOT NULL,
        journey TEXT NOT NULL
      );
      PRAGMA user_version = ${VERSION};
    `);
  }
}

function versionOf(db: DatabaseSync): number {
  return Number(db.prepare('PRAGMA user_version').get()?.user_version);
}

/** The journeys exist nowhere else. Without a copy next to the file, it is not converted. */
function saveCopy(db: DatabaseSync, file: string): string {
  const { dir, name, ext } = parse(file);
  const copy = format({ dir, name: `${name}-before-legs`, ext });
  const failed = `The journeys in ${file} were not converted, because they could not be copied to ${copy}`;
  try {
    // Created here, and only if there is none, so that the file removed after a failure is always our own.
    closeSync(openSync(copy, 'wx'));
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code !== 'EEXIST') {
      throw new Error(`${failed}. ${reasonOf(cause)}`, { cause });
    }
    throw new Error(
      `The journeys in ${file} must be converted, but there is already a copy from before: ${copy}. Move it to another folder, then start again`,
    );
  }
  try {
    // Unlike a copy of the file, it is complete even if another program is writing.
    db.prepare('VACUUM INTO ?').run(copy);
  } catch (cause) {
    removeCopy(copy);
    throw new Error(`${failed}. ${reasonOf(cause)}`, { cause });
  }
  return copy;
}

/** Otherwise it would stop the next start. */
function removeCopy(copy: string) {
  try {
    rmSync(copy);
  } catch (error) {
    // What failed before matters more.
    console.error(`${copy} could not be removed`, error);
  }
}

/** The version changes together with the journeys, so none of them is converted either. */
function isStillVersion1(db: DatabaseSync): boolean {
  try {
    return !db.isTransaction && versionOf(db) === 1;
  } catch {
    return false;
  }
}

function reasonOf(cause: unknown): string {
  return `The reason: ${cause instanceof Error ? cause.message : cause}`;
}

/**
 * From version 1, where a journey was what a leg is now. All journeys are converted, or none. A file of version 2 can
 * have some too: an old app that had it open during the conversion goes on writing them.
 */
function convertToLegs(db: DatabaseSync) {
  inTransaction(db, () => {
    // Changed in place: the order of the rows says which journey was added last.
    const update = db.prepare('UPDATE journeys SET journey = ? WHERE id = ?');
    for (const row of db.prepare('SELECT id, journey FROM journeys').all()) {
      const old = JSON.parse(String(row.journey)) as Leg & { via?: ViaPoint[]; legs?: SavedLeg[] };
      if (old.legs) continue;
      // The first journeys were saved before via points existed.
      const leg: SavedLeg = { ...old, id: randomUUID(), via: old.via ?? [] };
      update.run(JSON.stringify({ legs: [leg] }), String(row.id));
    }
    db.exec('PRAGMA user_version = 2');
  });
}

/** Everything that `work` changes is saved, or nothing when it throws. */
function inTransaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      // Some errors, such as a full disk, have already ended the transaction.
      if (db.isTransaction) db.exec('ROLLBACK');
    } catch (rollbackError) {
      // The first error says what went wrong.
      console.error(rollbackError);
    }
    throw error;
  }
}
