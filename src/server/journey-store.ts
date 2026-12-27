import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { SavedJourney } from '../core/api.ts';
import type { Journey } from '../core/journey.ts';
import type { ViaPoint } from '../core/path.ts';

export interface JourneyStore {
  add(journey: Journey): SavedJourney;
  /** Latest service date first, and among those the last one added. */
  list(): SavedJourney[];
  get(id: string): SavedJourney | undefined;
  /** Replaces all via points. Undefined when there is no such journey. */
  setVia(id: string, via: ViaPoint[]): SavedJourney | undefined;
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
  const updateVia = db.prepare("UPDATE journeys SET journey = json_set(journey, '$.via', json(?)) WHERE id = ?");
  const deleteOne = db.prepare('DELETE FROM journeys WHERE id = ?');
  const read = (row: Record<string, unknown>): SavedJourney => ({
    id: String(row.id),
    via: [], // For journeys saved before via points existed.
    ...(JSON.parse(String(row.journey)) as Journey & { via?: ViaPoint[] }),
  });
  const get = (id: string) => {
    const row = selectOne.get(id);
    return row && read(row);
  };

  return {
    add(journey) {
      const id = randomUUID();
      const saved = { ...journey, via: [] };
      insert.run(id, journey.serviceDate, JSON.stringify(saved));
      return { id, ...saved };
    },
    list: () => selectAll.all().map(read),
    get,
    setVia(id, via) {
      updateVia.run(JSON.stringify(via), id);
      return get(id);
    },
    remove: (id) => deleteOne.run(id).changes > 0,
    close: () => db.close(),
  };
}
