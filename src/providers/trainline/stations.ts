import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ListedStation } from '../../core/station-list.ts';
import { parseStations } from './parse.ts';

// One fixed version, so that everyone searches the same list. ODbL: see docs/in-depth/data-sources.md.
const STATIONS_CSV = {
  url: 'https://raw.githubusercontent.com/trainline-eu/stations/d379d23644779bb3f6a839f4827ef1205c43bfac/stations.csv',
  sha256: '88eebcc1f6ba10629baa188338916044a3cf7ff228b4615e06c28e926b37744e',
};
const TIMEOUT_MS = 300_000;

/** Reads the station list from `folder`, after downloading it if it is missing or damaged. */
export async function loadTrainlineStations(
  folder: string,
  source = STATIONS_CSV,
  fetchFile: typeof fetch = fetch,
): Promise<ListedStation[]> {
  const file = join(folder, 'stations.csv');
  const isGood = (body: Buffer) => createHash('sha256').update(body).digest('hex') === source.sha256;

  const saved = await readIfPresent(file);
  if (saved && isGood(saved)) return parseStations(saved.toString('utf8'));

  const response = await fetchFile(source.url, {
    headers: { 'user-agent': 'station-list/0.1' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Station list download: HTTP ${response.status}`);
  const body = Buffer.from(await response.arrayBuffer());
  if (!isGood(body)) throw new Error('Station list download: the file is not the expected one (wrong SHA-256)');

  // Renamed once complete, so that an interruption never leaves half a file under the final name.
  await mkdir(folder, { recursive: true });
  await writeFile(`${file}.part`, body);
  await rename(`${file}.part`, file);
  return parseStations(body.toString('utf8'));
}

async function readIfPresent(file: string): Promise<Buffer | undefined> {
  try {
    return await readFile(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}
