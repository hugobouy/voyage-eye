import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Feed } from './feeds.ts';
import { createGtfsSource } from './source.ts';

const feed: Feed = {
  id: 'feed',
  name: 'Feed',
  credit: '',
  domesticIn: ['FR'],
  internationalIn: [],
  describe: ({ headsign }) => ({ serviceName: headsign }),
};
let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'timetables-'));
});
afterEach(async () => {
  vi.restoreAllMocks();
  await rm(folder, { recursive: true });
});

/** Saves a copy with one train, named after the day it was saved, that runs on the given dates. */
async function save(savedOn: string, dates: string[], store = folder) {
  const text = {
    'agency.txt': 'agency_id,agency_name,agency_timezone\nA,A,Europe/Paris',
    'routes.txt': 'route_id,agency_id\nR,A',
    'trips.txt': `route_id,service_id,trip_id,trip_headsign\nR,S,T,saved ${savedOn}`,
    'calendar_dates.txt': `service_id,date,exception_type\n${dates.map((date) => `S,${date.replaceAll('-', '')},1`).join('\n')}`,
    'stops.txt': 'stop_id,stop_name,stop_lat,stop_lon\nP,Paris,48,2',
    'stop_times.txt': 'trip_id,arrival_time,departure_time,stop_id,stop_sequence\nT,09:00:00,09:00:00,P,0',
  };
  await write(
    savedOn,
    zipSync(Object.fromEntries(Object.entries(text).map(([name, body]) => [name, strToU8(body)]))),
    store,
  );
}
async function write(savedOn: string, file: Uint8Array, store = folder) {
  await mkdir(join(store, 'feed', savedOn), { recursive: true });
  await writeFile(join(store, 'feed', savedOn, '090500-gtfs.zip'), file);
}
const load = async (date: string) => {
  const timetable = await createGtfsSource(feed, [folder, join(folder, 'missing')]).load(date);
  return timetable && [timetable.snapshotDate, timetable.trains[0]?.serviceName];
};

test('uses the last copy saved by the date of travel that covers it', async () => {
  await save('2026-12-01', ['2026-12-05', '2026-12-10']);
  await save('2026-12-04', ['2026-12-05']);
  await save('2026-12-06', ['2026-12-05', '2026-12-10']);
  expect(await load('2026-12-05')).toEqual(['2026-12-04', 'saved 2026-12-04']);
  expect(await load('2026-12-10')).toEqual(['2026-12-06', 'saved 2026-12-06']);
  expect(await load('2026-12-11')).toBeUndefined();
});

test('uses a later copy when there is no earlier one', async () => {
  await save('2026-12-06', ['2026-12-05']);
  expect(await load('2026-12-05')).toEqual(['2026-12-06', 'saved 2026-12-06']);
});

test('gives the credits of the archive only with its copies', async () => {
  const archive = join(folder, 'archive');
  await save('2026-02-01', ['2026-02-05'], archive);
  await save('2026-12-04', ['2026-12-05']);
  const archiveCredits = { credit: 'Feed, from the archive' };
  const source = createGtfsSource({ ...feed, archiveCredits }, [folder, archive]);
  expect((await source.load('2026-02-05'))?.credits).toEqual(archiveCredits);
  expect(await source.load('2026-12-05')).not.toHaveProperty('credits');
});

test('passes over a damaged copy', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await save('2026-12-01', ['2026-12-05']);
  await write('2026-12-04', strToU8('not a zip file'));
  expect(await load('2026-12-05')).toEqual(['2026-12-01', 'saved 2026-12-01']);
  expect(log).toHaveBeenCalledOnce();
});

test('does not unpack a table that would fill the memory', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const file = Buffer.from(zipSync({ 'trips.txt': strToU8('small') }, { level: 0 }));
  // The size once unpacked, in the list of files at the end of a zip file.
  file.writeUInt32LE(201e6, file.lastIndexOf('PK\x01\x02') + 24);
  await write('2026-12-04', file);
  expect(await load('2026-12-05')).toBeUndefined();
  expect(String(log.mock.calls[0]?.[1])).toContain('trips.txt is too large');
});

test('tries again after a copy could not be read', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const source = createGtfsSource(feed, [folder]);
  await write('2026-12-04', strToU8('not a zip file'));
  expect(await source.load('2026-12-05')).toBeUndefined();
  await save('2026-12-04', ['2026-12-05']);
  expect((await source.load('2026-12-05'))?.snapshotDate).toBe('2026-12-04');
});

test('gives the first and last day a copy was saved, in all folders, without reading one', async () => {
  const archive = join(folder, 'archive');
  const saved = () => createGtfsSource(feed, [folder, archive, join(folder, 'missing')]).savedDays();
  expect(await saved()).toBeUndefined();
  await write('2026-12-04', strToU8('not a zip file'));
  expect(await saved()).toEqual({ first: '2026-12-04', last: '2026-12-04' });
  await mkdir(join(archive, 'feed', '2026-02-01'), { recursive: true });
  await writeFile(join(archive, 'feed', '2026-02-01', 'gtfs.zip'), '');
  await write('2026-13-45', strToU8(''));
  await write('2026-02-31', strToU8(''));
  // A download that was interrupted.
  await mkdir(join(folder, 'feed', '2026-12-05'));
  await writeFile(join(folder, 'feed', '2026-12-05', '090500-gtfs.zip.part'), '');
  expect(await saved()).toEqual({ first: '2026-02-01', last: '2026-12-04' });
});
