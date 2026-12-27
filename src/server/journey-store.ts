import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { SavedJourney } from '../core/api.ts';
import type { Journey } from '../core/journey.ts';

export interface JourneyStore {
  add(journey: Journey): SavedJourney;
  /** Latest service date first, and among those the last one added. */
  list(): SavedJourney[];
  get(id: string): SavedJourney | undefined;
  /** False when there is no such journey. */
  remove(id: string): boolean;
  close(): void;
}

const VERSION = 1;

/** Keeps journeys in an SQLite file, or in memory with ":memory:". */
export function openJourneyStore(file: string): JourneyStore {
  const db = new DatabaseSync(file);
  // For the day the table changes: tells which version wrote the file.
  const version = Number(db.prepare('PRAGMA user_version').get()?.user_version);
  if (version > VERSION) {
    db.close();
    throw new Error('The journeys were saved by a newer version of Voyage Eye');
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS journeys (
      id TEXT PRIMARY KEY,
      service_date TEXT NOT NULL,
      journey TEXT NOT NULL
    );
    PRAGMA user_version = ${VERSION};
  `);

  const insert = db.prepare('INSERT INTO journeys (id, service_date, journey) VALUES (?, ?, ?)');
  const selectAll = db.prepare('SELECT id, journey FROM journeys ORDER BY service_date DESC, rowid DESC');
  const selectOne = db.prepare('SELECT id, journey FROM journeys WHERE id = ?');
  const deleteOne = db.prepare('DELETE FROM journeys WHERE id = ?');
  const read = (row: Record<string, unknown>): SavedJourney => ({
    id: String(row.id),
    ...(JSON.parse(String(row.journey)) as Journey),
  });

  return {
    add(journey) {
      const id = randomUUID();
      insert.run(id, journey.serviceDate, JSON.stringify(journey));
      return { id, ...journey };
    },
    list: () => selectAll.all().map(read),
    get(id) {
      const row = selectOne.get(id);
      return row && read(row);
    },
    remove: (id) => deleteOne.run(id).changes > 0,
    close: () => db.close(),
  };
}
