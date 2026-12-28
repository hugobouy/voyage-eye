import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { format, parse } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SavedJourney, SavedLeg } from '../core/api.ts';
import type { Journey, Leg } from '../core/journey.ts';
import type { ViaPoint } from '../core/path.ts';
import { changeLeg, newLeg } from './legs.ts';

export interface JourneyStore {
  /** Gives an id to the journey and to each of its legs. */
  add(journey: Journey): SavedJourney;
  /** Latest date of the first leg first, and among those the last one added. */
  list(): SavedJourney[];
  get(id: string): SavedJourney | undefined;
  /**
   * Replaces the legs by what `change` makes of them, without anything else being saved in between. Undefined when there
   * is no such journey. Nothing is saved when `change` gives undefined or throws.
   */
  change(id: string, change: (legs: SavedLeg[]) => SavedLeg[] | undefined): SavedJourney | undefined;
  /** Replaces all via points of a leg. Undefined when there is no such journey or leg. */
  setVia(id: string, legId: string, via: ViaPoint[]): SavedJourney | undefined;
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
  const selectAll = db.prepare('SELECT id, journey FROM journeys ORDER BY service_date DESC, rowid DESC');
  const selectOne = db.prepare('SELECT id, journey FROM journeys WHERE id = ?');
  const update = db.prepare('UPDATE journeys SET service_date = ?, journey = ? WHERE id = ?');
  const deleteOne = db.prepare('DELETE FROM journeys WHERE id = ?');
  const read = (row: Record<string, unknown>): SavedJourney => ({
    id: String(row.id),
    ...(JSON.parse(String(row.journey)) as { legs: SavedLeg[] }),
  });
  const get = (id: string) => {
    const row = selectOne.get(id);
    return row && read(row);
  };
  /** The date has its own column, to sort the list. */
  const dateOf = ([first]: SavedLeg[]) => {
    if (!first) throw new RangeError('A journey has at least one leg');
    return first.serviceDate;
  };

  const change: JourneyStore['change'] = (id, changeLegs) =>
    inTransaction(db, () => {
      const journey = get(id);
      const legs = journey && changeLegs(journey.legs);
      if (!legs) return undefined;
      update.run(dateOf(legs), JSON.stringify({ legs }), id);
      return { id, legs };
    });

  return {
    add(journey) {
      const id = randomUUID();
      const legs = journey.legs.map(newLeg);
      insert.run(id, dateOf(legs), JSON.stringify({ legs }));
      return { id, legs };
    },
    list: () => selectAll.all().map(read),
    get,
    change,
    setVia: (id, legId, via) => change(id, (legs) => changeLeg(legs, legId, (leg) => ({ ...leg, via }))),
    remove: (id) => deleteOne.run(id).changes > 0,
    close: () => db.close(),
  };
}

function prepareFile(db: DatabaseSync, file: string) {
  const version = Number(db.prepare('PRAGMA user_version').get()?.user_version);
  if (version > VERSION) throw new Error('The journeys were saved by a newer version of Voyage Eye');
  if (version === 1) {
    const copy = saveCopy(db, file);
    try {
      convertToLegs(db);
    } catch (cause) {
      throw new Error(`The journeys in ${file} could not be converted. The file has not changed. Its copy is ${copy}`, {
        cause,
      });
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

/** The journeys exist nowhere else. Without a copy next to the file, it is not converted. */
function saveCopy(db: DatabaseSync, file: string): string {
  const { dir, name, ext } = parse(file);
  const copy = format({ dir, name: `${name}-before-legs`, ext });
  if (existsSync(copy)) {
    throw new Error(
      `The journeys in ${file} must be converted, but there is already a copy from before: ${copy}. Move it to another folder, then start again`,
    );
  }
  try {
    // Unlike a copy of the file, it is complete even if another program is writing.
    db.prepare('VACUUM INTO ?').run(copy);
  } catch (cause) {
    throw new Error(`The journeys in ${file} were not converted, because they could not be copied to ${copy}`, {
      cause,
    });
  }
  return copy;
}

/** From version 1, where a journey was what a leg is now. All journeys are converted, or none. */
function convertToLegs(db: DatabaseSync) {
  inTransaction(db, () => {
    // Changed in place: the order of the rows says which journey was added last.
    const update = db.prepare('UPDATE journeys SET journey = ? WHERE id = ?');
    for (const row of db.prepare('SELECT id, journey FROM journeys').all()) {
      const old = JSON.parse(String(row.journey)) as Leg & { via?: ViaPoint[] };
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
    // Some errors, such as a full disk, have already ended the transaction.
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}
