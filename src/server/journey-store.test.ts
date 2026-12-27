import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from 'vitest';
import type { Journey } from '../core/journey.ts';
import type { ViaPoint } from '../core/path.ts';
import { openJourneyStore } from './journey-store.ts';

const journey = (serviceDate: string, serviceName = 'TGV 6607'): Journey => ({
  mode: 'rail',
  serviceName,
  serviceDate,
  calls: [{ station: { id: 'a', name: 'Paris', position: [2.37, 48.84], timeZone: 'Europe/Paris' } }],
  provenance: { kind: 'manual', sourceId: 'manual' },
});

test('journeys are still there after closing the file', () => {
  const folder = mkdtempSync(join(tmpdir(), 'journeys-'));
  try {
    const file = join(folder, 'test.sqlite');
    const before = openJourneyStore(file);
    const saved = before.add(journey('2026-05-01'));
    before.close();

    const after = openJourneyStore(file);
    expect(after.get(saved.id)).toEqual({ id: saved.id, ...journey('2026-05-01'), via: [] });
    after.close();
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test('lists the latest service date first, then the last one added', () => {
  const store = openJourneyStore(':memory:');
  store.add(journey('2026-05-01', 'old'));
  store.add(journey('2026-06-01', 'first of the day'));
  store.add(journey('2026-06-01', 'second of the day'));
  store.add(journey('2025-12-31', 'oldest'));
  expect(store.list().map((saved) => saved.serviceName)).toEqual([
    'second of the day',
    'first of the day',
    'old',
    'oldest',
  ]);
});

test('reads and corrects a journey saved before via points existed', () => {
  const folder = mkdtempSync(join(tmpdir(), 'journeys-'));
  try {
    const file = join(folder, 'test.sqlite');
    openJourneyStore(file).close();
    const db = new DatabaseSync(file);
    const old = journey('2026-05-01', 'Tréno “9544”');
    db.prepare('INSERT INTO journeys VALUES (?, ?, ?)').run('old', old.serviceDate, JSON.stringify(old));
    db.close();

    const store = openJourneyStore(file);
    expect(store.get('old')).toEqual({ id: 'old', ...old, via: [] });
    const via: ViaPoint[] = [{ position: [2.5, 48.1], afterCall: 0 }];
    expect(store.setVia('old', via)).toEqual({ id: 'old', ...old, via });
    store.close();
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test('replaces the via points of one journey, which keeps its place in the list', () => {
  const store = openJourneyStore(':memory:');
  const first = store.add(journey('2026-05-01', 'first'));
  const second = store.add(journey('2026-05-01', 'second'));
  const via: ViaPoint[] = [{ position: [2.5, 48.1], afterCall: 0 }];
  store.setVia(first.id, [...via, ...via]);
  expect(store.setVia(first.id, via)).toEqual({ ...first, via });
  expect(store.list()).toEqual([second, { ...first, via }]);
  expect(store.setVia('none', via)).toBeUndefined();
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
