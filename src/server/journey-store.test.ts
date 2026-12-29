import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { SavedJourney, SavedLeg } from '../core/api.ts';
import type { Journey, Leg } from '../core/journey.ts';
import type { Path, ViaPoint } from '../core/path.ts';
import type { VideoOptions } from '../core/video.ts';
import { openJourneyStore } from './journey-store.ts';
import { changeLeg } from './legs.ts';
import { setSketch, sketchOf } from './sketch.ts';

const leg = (serviceDate: string, serviceName = 'TGV 6607'): Leg => ({
  mode: 'rail',
  serviceName,
  serviceDate,
  calls: [{ station: { id: 'a', name: 'Paris', position: [2.37, 48.84], timeZone: 'Europe/Paris' } }],
  provenance: { kind: 'manual', sourceId: 'manual' },
});
const journey = (serviceDate: string, serviceName?: string): Journey => ({ legs: [leg(serviceDate, serviceName)] });
const via: ViaPoint[] = [{ position: [2.5, 48.1], afterCall: 0 }];
const path: Path = { line: [[2.37, 48.84]], distance: 5000, passes: [0] };
const firstLeg = ({ legs }: SavedJourney) => legs[0] as SavedLeg;
const names = (journeys: SavedJourney[]) => journeys.map((saved) => firstLeg(saved).serviceName);
const newId = expect.stringMatching(/^[0-9a-f-]{36}$/);

let folder: string;
let file: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'journeys-'));
  file = join(folder, 'test.sqlite');
});
afterEach(() => rmSync(folder, { recursive: true }));

test('journeys are still there after closing the file, with the same ids', () => {
  const before = openJourneyStore(file);
  const saved = before.add({ legs: [leg('2026-05-01', 'train'), leg('2026-05-02', 'bus')] });
  before.close();
  expect(saved).toEqual({
    id: newId,
    legs: [
      { ...leg('2026-05-01', 'train'), id: newId, via: [] },
      { ...leg('2026-05-02', 'bus'), id: newId, via: [] },
    ],
  });
  expect(new Set([saved.id, ...saved.legs.map(({ id }) => id)]).size).toBe(3);

  const after = openJourneyStore(file);
  expect(after.get(saved.id)).toEqual(saved);
  after.close();
  expect(existsSync(join(folder, 'test-before-legs.sqlite'))).toBe(false);
});

test('lists the latest service date first, then the last one added', () => {
  const store = openJourneyStore(':memory:');
  store.add(journey('2026-05-01', 'old'));
  store.add(journey('2026-06-01', 'first of the day'));
  store.add(journey('2026-06-01', 'second of the day'));
  store.add(journey('2025-12-31', 'oldest'));
  expect(names(store.list())).toEqual(['second of the day', 'first of the day', 'old', 'oldest']);
});

test('lists the last one added first, also after a journey was changed or removed', () => {
  const store = openJourneyStore(file);
  const first = store.add(journey('2026-06-01', 'first'));
  const gone = store.add(journey('2026-06-02', 'gone'));
  store.add(journey('2026-05-01', 'second'));
  store.remove(gone.id);
  store.add(journey('2026-05-15', 'third'));
  store.change(first.id, (legs) => legs.map((each) => ({ ...each, serviceDate: '2026-07-01' })));
  store.close();
  const again = openJourneyStore(file);
  expect(names(again.list('added'))).toEqual(['third', 'second', 'first']);
  expect(names(again.list('date'))).toEqual(['first', 'third', 'second']);
  again.close();
});

test('keeps the options of the video after closing the file, and when the legs change', () => {
  const store = openJourneyStore(file);
  const saved = store.add(journey('2026-05-01'));
  expect(saved).not.toHaveProperty('video');
  const video: VideoOptions = { from: { name: 'Home', stationId: 'a' }, look: 'night', length: 'long' };
  expect(store.setVideo(saved.id, video)).toEqual({ ...saved, video });
  store.change(saved.id, (legs) => legs.map((each) => ({ ...each, via })));
  store.close();
  const again = openJourneyStore(file);
  expect(again.get(saved.id)).toEqual({ ...saved, legs: [{ ...firstLeg(saved), via }], video });
  expect(again.setVideo(saved.id, { fps: 30 })?.video).toEqual({ fps: 30 });
  expect(again.setVideo('none', video)).toBeUndefined();
  again.close();
});

test('keeps the sketch of a leg after closing the file, but not when an older version of the app moved a via point', () => {
  const store = openJourneyStore(file);
  const [journeyId, other] = [store.add(journey('2026-05-01')), store.add(journey('2026-05-02'))].map(({ id }) => id);
  if (!journeyId || !other) throw new Error('No journeys');
  for (const id of [journeyId, other]) {
    store.change(id, ([first]) => first && setSketch([first], first.id, sketchOf(first, path)));
  }
  store.close();

  const db = new DatabaseSync(file);
  const text = String(db.prepare('SELECT journey FROM journeys WHERE id = ?').get(journeyId)?.journey);
  // It writes back what it does not know.
  const changed = text.replace('"via":[]', `"via":${JSON.stringify(via)}`);
  db.prepare('UPDATE journeys SET journey = ? WHERE id = ?').run(changed, journeyId);
  db.close();

  const again = openJourneyStore(file);
  expect(again.list().map((saved) => firstLeg(saved).sketch?.distance)).toEqual([5000, undefined]);
  expect(again.get(journeyId)).toMatchObject({ legs: [{ via }] });
  again.close();
});

test('replaces the via points of one leg, and its journey keeps its place in the list', () => {
  const store = openJourneyStore(':memory:');
  const setVia = (id: string, legId: string, via: ViaPoint[]) =>
    store.change(id, (legs) => changeLeg(legs, legId, (leg) => ({ ...leg, via })));
  const first = store.add({ legs: [leg('2026-05-01', 'train'), leg('2026-05-01', 'bus')] });
  const second = store.add(journey('2026-05-01', 'second'));
  const [train, bus] = first.legs;
  if (!train || !bus) throw new Error('No legs');
  setVia(first.id, bus.id, [...via, ...via]);
  const changed = { ...first, legs: [train, { ...bus, via }] };
  expect(setVia(first.id, bus.id, via)).toEqual(changed);
  expect(store.list()).toEqual([second, changed]);
  expect(setVia('none', bus.id, via)).toBeUndefined();
  expect(setVia(second.id, bus.id, via)).toBeUndefined();
  expect(store.list()).toEqual([second, changed]);
});

test('changes all legs at once, and the date in the list follows the first one', () => {
  const store = openJourneyStore(file);
  const changed = store.add({ legs: [leg('2026-05-03', 'bus'), leg('2026-05-01', 'train')] });
  const other = store.add(journey('2026-05-02', 'other'));
  expect(names(store.list())).toEqual(['bus', 'other']);
  const reversed = { ...changed, legs: changed.legs.toReversed() };
  expect(store.change(changed.id, (legs) => legs.toReversed())).toEqual(reversed);
  expect(store.list()).toEqual([other, reversed]);
  store.close();
  const again = openJourneyStore(file);
  expect(again.list()).toEqual([other, reversed]);
  again.close();
});

test('saves nothing when a change is refused, and can still save after it', () => {
  const store = openJourneyStore(':memory:');
  const saved = store.add(journey('2026-05-01'));
  const refuse = () => {
    throw new Error('refused');
  };
  expect(() => store.change(saved.id, refuse)).toThrow('refused');
  expect(() => store.change(saved.id, () => [])).toThrow('at least one leg');
  expect(store.change(saved.id, () => undefined)).toBeUndefined();
  expect(store.change('none', (legs) => legs)).toBeUndefined();
  expect(store.list()).toEqual([saved]);
  expect(store.change(saved.id, (legs) => [...legs, ...legs])?.legs).toHaveLength(2);
});

test('removes one journey only', () => {
  const store = openJourneyStore(':memory:');
  const gone = store.add(journey('2026-05-01'));
  const kept = store.add(journey('2026-05-01'));
  expect(store.remove(gone.id)).toBe(true);
  expect(store.remove(gone.id)).toBe(false);
  expect(store.get(gone.id)).toBeUndefined();
  expect(store.list()).toEqual([kept]);
});

test('refuses a file of a newer version', () => {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA user_version = 3');
  db.close();
  expect(() => openJourneyStore(file)).toThrow('newer version');
});

describe('a file from before journeys had legs', () => {
  const copy = () => join(folder, 'test-before-legs.sqlite');

  /** Each row is an id, a date and the journey as text. */
  function writeOldFile(...rows: [id: string, serviceDate: string, journey: string][]) {
    const db = new DatabaseSync(file);
    db.exec(`
      CREATE TABLE journeys (id TEXT PRIMARY KEY, service_date TEXT NOT NULL, journey TEXT NOT NULL);
      PRAGMA user_version = 1;
    `);
    const insert = db.prepare('INSERT INTO journeys VALUES (?, ?, ?)');
    for (const row of rows) insert.run(...row);
    db.close();
  }
  const row = (id: string, old: Leg & { via?: ViaPoint[] }): [string, string, string] => [
    id,
    old.serviceDate,
    JSON.stringify(old),
  ];
  function readRows(path: string) {
    const db = new DatabaseSync(path, { readOnly: true });
    const rows = db.prepare('SELECT id, service_date, journey FROM journeys ORDER BY rowid').all();
    const version = db.prepare('PRAGMA user_version').get()?.user_version;
    db.close();
    return { version, rows: rows.map((columns) => Object.values(columns)) };
  }

  test('is converted, with and without via points, in the same order', () => {
    const withoutVia = leg('2026-05-01', 'Tréno “9544”');
    const withVia = { ...leg('2026-05-01', 'second of the day'), operator: 'SNCF', via };
    // Ids in the opposite order, so that only the order of the rows can give the right list.
    const rows = [row('z', withoutVia), row('y', withVia), row('x', { ...leg('2026-06-01', 'latest'), via: [] })];
    writeOldFile(...rows);

    const store = openJourneyStore(file);
    const converted = store.list();
    expect(converted).toEqual([
      { id: 'x', legs: [{ ...leg('2026-06-01', 'latest'), id: newId, via: [] }] },
      { id: 'y', legs: [{ ...withVia, id: newId }] },
      { id: 'z', legs: [{ ...withoutVia, id: newId, via: [] }] },
    ]);
    expect(new Set(converted.map((saved) => firstLeg(saved).id)).size).toBe(3);
    store.close();
    expect(readRows(copy())).toEqual({ version: 1, rows });

    // Opened again, there is nothing left to convert.
    const again = openJourneyStore(file);
    expect(again.list()).toEqual(converted);
    const [, , last] = converted;
    if (!last) throw new Error('No journey');
    expect(again.change('z', (legs) => legs.map((each) => ({ ...each, via })))?.legs).toEqual([
      { ...firstLeg(last), via },
    ]);
    again.close();
  });

  test('does not change when one journey cannot be converted, and leaves no copy that blocks the next start', () => {
    writeOldFile(row('a', leg('2026-05-01')), ['b', '2026-05-02', '{"mode":'], row('c', leg('2026-05-03')));
    const before = readFileSync(file);
    for (const _ of ['first start', 'second start']) {
      // The end is what JSON.parse says.
      expect(() => openJourneyStore(file)).toThrow(/could not be converted.* has not changed.*JSON/);
      expect(readFileSync(file).equals(before)).toBe(true);
      expect(existsSync(copy())).toBe(false);
    }
  });

  test('is not converted when it cannot be copied, and the unfinished copy is removed', () => {
    const large = { ...leg('2026-05-01'), operator: 'x'.repeat(20_000) };
    writeOldFile(row('a', large), row('b', large));
    // The first page has the version, and stays readable.
    const damaged = readFileSync(file);
    damaged.fill(0xff, 4096);
    writeFileSync(file, damaged);
    for (const _ of ['first start', 'second start']) {
      expect(() => openJourneyStore(file)).toThrow(/could not be copied.*malformed/);
      expect(readFileSync(file).equals(damaged)).toBe(true);
      expect(existsSync(copy())).toBe(false);
    }
  });

  test('is not converted when there is a copy already, which is kept', () => {
    writeOldFile(row('a', leg('2026-05-01')));
    writeFileSync(copy(), '');
    const before = readFileSync(file);
    expect(() => openJourneyStore(file)).toThrow('already a copy');
    expect(readFileSync(copy(), 'utf8')).toBe('');
    expect(readFileSync(file).equals(before)).toBe(true);
  });

  test('can still be written by an old app after it was converted, so the next start converts what is left', () => {
    const store = openJourneyStore(file);
    const converted = store.add(journey('2026-05-02', 'converted'));
    store.close();
    const db = new DatabaseSync(file);
    const insert = db.prepare('INSERT INTO journeys VALUES (?, ?, ?)');
    insert.run(...row('late', { ...leg('2026-05-01', 'late'), via }));
    db.close();

    const again = openJourneyStore(file);
    const journeys = again.list();
    expect(journeys).toEqual([converted, { id: 'late', legs: [{ ...leg('2026-05-01', 'late'), id: newId, via }] }]);
    again.close();
    const third = openJourneyStore(file);
    expect(third.list()).toEqual(journeys);
    third.close();
  });
});
