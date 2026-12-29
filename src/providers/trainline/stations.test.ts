import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { loadTrainlineStations } from './stations.ts';

const CSV = `id;name;uic;latitude;longitude;parent_station_id;country;time_zone;is_city;is_main_station;trenitalia_id;renfe_id;trenord_id;atoc_id;same_as
1;Meaux;87;48.9;2.8;;FR;Europe/Paris;f;f;;;;
`;
const source = { url: 'https://example.test/stations.csv', sha256: createHash('sha256').update(CSV).digest('hex') };
const answering = (body: string, status = 200) => vi.fn(async () => new Response(body, { status }));

let folder: string;
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'stations-'));
});
afterEach(() => rm(folder, { recursive: true }));

test('downloads the list once, then reuses the file', async () => {
  const download = answering(CSV);
  const first = await loadTrainlineStations(folder, source, download);
  const second = await loadTrainlineStations(folder, source, download);
  expect(first.map(({ station }) => station.name)).toEqual(['Meaux']);
  expect(second).toEqual(first);
  expect(download).toHaveBeenCalledTimes(1);
  expect(await readdir(folder)).toEqual(['stations.csv']);
});

test('downloads a damaged file again', async () => {
  await writeFile(join(folder, 'stations.csv'), CSV.slice(0, -10));
  await loadTrainlineStations(folder, source, answering(CSV));
  expect(await readFile(join(folder, 'stations.csv'), 'utf8')).toBe(CSV);
});

test('refuses a download that is not the expected file, and keeps nothing of it', async () => {
  await expect(loadTrainlineStations(folder, source, answering(`${CSV}2;Other`))).rejects.toThrow('SHA-256');
  await expect(loadTrainlineStations(folder, source, answering('Not found', 404))).rejects.toThrow('404');
  expect(await readdir(folder)).toEqual([]);
});
