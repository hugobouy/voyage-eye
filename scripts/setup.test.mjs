import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { plan, setUp } from './setup.mjs';

const network = { date: '2026-01-02', url: 'https://rail.test/', sha256: '', bytes: 3_000_000, unpackedBytes: 5 };
const source = (id, urls = []) => ({ id, url: `https://${id}.test/`, file: 'gtfs.zip', archive: { name: id, urls } });
const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

let data;
beforeEach(async () => {
  data = await mkdtemp(join(tmpdir(), 'setup-'));
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await rm(data, { recursive: true });
});

test('one failure does not stop the others, and each is explained at the end', async () => {
  // The pauses between two requests.
  vi.stubGlobal('setTimeout', (run) => setImmediate(run));
  const asked = [];
  vi.stubGlobal('fetch', async (url) => {
    asked.push(url);
    if (url === 'https://es-renfe.test/') return new Response(ZIP);
    return new Response(null, { status: url.includes('zenodo') ? 429 : 500 });
  });
  const lines = [];
  const missing = await setUp({
    data,
    network,
    needsRail: true,
    sources: [source('fr-sncf'), source('es-renfe')],
    log: (line) => lines.push(line),
  });

  expect(missing).toEqual([
    expect.stringMatching(/^The railways\. Trains have no route/),
    expect.stringMatching(/^The list of stations\./),
    expect.stringMatching(/^The timetable of SNCF of today\./),
    expect.stringMatching(/^Some past timetables\./),
  ]);
  expect(lines).toContain('  Renfe: 0.0 MB, saved');
  expect(await readdir(join(data, 'snapshots', 'es-renfe'))).toHaveLength(2);
  expect(asked.filter((url) => url.includes('zenodo'))).toHaveLength(1);
});

test('downloads the railways only when they are missing, or when told to replace them', async () => {
  const text = async (options) => (await plan({ data, network, ...options })).lines.join('\n');
  expect(await text()).toContain('3 MB  railways');
  await mkdir(join(data, 'rail'));
  await writeFile(join(data, 'rail', 'ways.opl'), 'made here');
  expect(await plan({ data, network })).toMatchObject({ needsRail: false });
  expect(await text()).toContain('--replace-rail');
  expect(await plan({ data, network, replaceRail: true })).toMatchObject({ needsRail: true });
  await writeFile(join(data, 'rail', 'ways.opl'), '12345');
  expect(await plan({ data, network, replaceRail: true })).toMatchObject({ needsRail: false });
});

test('asks nothing of the archive without the past', async () => {
  const { lines, total } = await plan({ data, network, withoutPast: true });
  expect(lines.join()).not.toContain('archive');
  expect(total).toBe((await plan({ data, network })).total - 60);

  const asked = [];
  vi.stubGlobal('fetch', async (url) => {
    asked.push(url);
    return new Response(url.includes('renfe') ? ZIP : null, { status: url.includes('renfe') ? 200 : 500 });
  });
  await setUp({ data, network, needsRail: false, withoutPast: true, sources: [source('es-renfe')], log: () => {} });
  expect(asked).toContain('https://es-renfe.test/');
  expect(asked.filter((url) => url.includes('zenodo'))).toEqual([]);
});

test('downloads nothing when nobody can answer', async () => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [join(import.meta.dirname, 'setup.mjs')], {
    env: { ...process.env, VOYAGE_EYE_DATA: data },
    encoding: 'utf8',
    input: '',
  });
  expect(status).toBe(1);
  expect(stdout).toContain('MB to download');
  expect(stderr).toContain('--yes');
  expect(await readdir(data)).toEqual([]);
});
