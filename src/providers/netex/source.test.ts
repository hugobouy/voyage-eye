import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { strToU8, zipSync } from 'fflate';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { netex, type StopRow } from './fixture.ts';
import { createNetexSources } from './source.ts';

const STOPS: StopRow[] = [
  ['830006421', 'FIRENZE S.M.N.', 11.25, 43.78],
  ['830001700', 'MILANO CENTRALE', 9.2, 45.49],
];
let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'timetables-'));
});
afterEach(async () => {
  vi.restoreAllMocks();
  await rm(folder, { recursive: true });
});

/** A copy with one train, that runs every day of a month. */
const copy = (from: string) =>
  netex(STOPS, [
    {
      id: 'J',
      from,
      calls: [
        ['830006421', '-', '16:55'],
        ['830001700', '18:50', '-'],
      ],
    },
  ]);
async function save(savedOn: string, name: string, file: Uint8Array) {
  await mkdir(join(folder, 'it-trenitalia', savedOn), { recursive: true });
  await writeFile(join(folder, 'it-trenitalia', savedOn, name), file);
}
const source = () => {
  const found = createNetexSources([folder]).find(({ id }) => id === 'it-trenitalia');
  if (!found) throw new Error('No Trenitalia');
  return found;
};

test('reads the daily copies and those of the archive', async () => {
  await save('2026-05-27', 'netex.zip', zipSync({ 'trenitalia.xml': strToU8(copy('2026-10-01')) }));
  await save('2026-12-04', '090500-netex.xml.gz', gzipSync(copy('2026-12-01')));
  const trenitalia = source();
  expect(await trenitalia.load('2026-10-02')).toMatchObject({
    snapshotDate: '2026-05-27',
    trains: [{}, { serviceName: 'Frecciarossa 9544', calls: [{ stop: { uic: '8306421' } }, {}] }],
  });
  expect((await trenitalia.load('2026-12-05'))?.snapshotDate).toBe('2026-12-04');
  expect(await trenitalia.load('2027-02-01')).toBeUndefined();
});

test('reads a copy once for all its dates', async () => {
  await save('2026-12-04', 'netex.xml.gz', gzipSync(copy('2026-12-01')));
  const trenitalia = source();
  const [first] = (await trenitalia.load('2026-12-05'))?.trains ?? [];
  await save('2026-12-04', 'netex.xml.gz', strToU8('changed'));
  const [second] = (await trenitalia.load('2026-12-06'))?.trains ?? [];
  expect(second?.calls[0]?.stop).toBe(first?.calls[0]?.stop);
});

test.each([
  ['gz', gzipSync(copy('2026-12-01')).subarray(0, 300)],
  ['zip', zipSync({ 'trenitalia.xml': strToU8(copy('2026-12-01')) }).subarray(0, 300)],
])('passes over a damaged %s copy, and tries it again later', async (extension, damaged) => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await save('2026-12-01', 'netex.xml.gz', gzipSync(copy('2026-12-01')));
  await save('2026-12-04', `netex.xml.${extension}`, damaged);
  const trenitalia = source();
  expect((await trenitalia.load('2026-12-05'))?.snapshotDate).toBe('2026-12-01');
  expect(log).toHaveBeenCalledOnce();
  await save(
    '2026-12-04',
    `netex.xml.${extension}`,
    extension === 'gz' ? gzipSync(copy('2026-12-01')) : zipSync({ 'a.xml': strToU8(copy('2026-12-01')) }),
  );
  expect((await trenitalia.load('2026-12-05'))?.snapshotDate).toBe('2026-12-04');
});
