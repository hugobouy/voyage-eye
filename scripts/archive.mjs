// Fills data/archive/<source>/<date>/ with past timetables from the Transitous archive (https://zenodo.org/records/24858425),
// for journeys made before the first daily copy. What is already there is never changed.
// Usage: node scripts/archive.mjs [--list] [source-id ...]
// --list shows what would be downloaded, and stops there.
import { createHash } from 'node:crypto';
import { mkdir, readdir, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { chooseCopies, findCopies, readCsv } from './archive-catalog.mjs';
import { DATA } from './data-folder.mjs';
import { readBody } from './read-body.mjs';
import { chooseSources } from './sources.mjs';

const API = 'https://zenodo.org/api/records';
/** The archive is two series of monthly records: the files as published, and those cleaned by Transitous. */
const RAW = '24841930';
const CLEANED = '24837569';
const TIMEOUT_MS = 300_000;
const PAUSE_MS = 1_000;
/** Zenodo is overloaded now and then, for a moment. One such answer must not lose the whole archive. */
const OVERLOADED = [502, 503, 504];
const LONGER_PAUSES_MS = [10_000, 30_000];

/** Zenodo wants no more requests for now. Nothing else should be asked. */
export class RefusedError extends Error {}

/** One request at a time, with a pause: Zenodo is a free public service. */
async function get(url, headers = {}, longerPauses = LONGER_PAUSES_MS) {
  await new Promise((r) => setTimeout(r, PAUSE_MS));
  const res = await fetch(url, {
    headers: { 'user-agent': 'timetable-archive/0.1', ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 429 || res.status === 403) {
    await res.body?.cancel();
    throw new RefusedError(
      `Zenodo refuses more requests (HTTP ${res.status}). Try again later: what is saved is kept.`,
    );
  }
  const [pause, ...others] = longerPauses;
  if (pause && OVERLOADED.includes(res.status)) {
    await res.body?.cancel();
    await new Promise((r) => setTimeout(r, pause));
    return get(url, headers, others);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res;
}

async function listRecords(series) {
  const records = [];
  let url = `${API}?q=conceptrecid:${series}&all_versions=true&size=25`;
  while (url) {
    const page = JSON.parse(await readBody(await get(url)));
    records.push(...page.hits.hits);
    url = page.links.next;
  }
  return records.map(({ id, metadata: { title } }) => {
    // The other dates of a record are those of its publication on Zenodo, months later.
    const date = /\((\d{4}-\d{2}-\d{2})\)$/.exec(title)?.[1];
    if (!date) throw new Error(`Record ${id} has no date in its title: ${title}`);
    return { record: id, date, isRaw: series === RAW };
  });
}

async function isSaved(store, { id, date }) {
  try {
    return (await readdir(join(store, id, date))).some((name) => /\.(zip|gz)$/.test(name));
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

async function save(store, { id, date, file, record, shard, offset, length, sha256 }) {
  const url = `${API}/${record}/files/${encodeURIComponent(shard)}/content`;
  const res = await get(url, { range: `bytes=${offset}-${offset + length - 1}` });
  if (res.status !== 206) {
    await res.body.cancel();
    throw new Error('the server did not give the requested part of the file');
  }
  const body = await readBody(res);
  if (createHash('sha256').update(body).digest('hex') !== sha256) throw new Error('the file is damaged');
  const target = join(store, id, date, file);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(`${target}.part`, body);
  await rename(`${target}.part`, target);
}

const megabytes = (copies) => `${(copies.reduce((sum, { length }) => sum + length, 0) / 1e6).toFixed(1)} MB`;

/**
 * Adds the past copies that are missing, and returns those that could not be downloaded. `log` gets the progress,
 * `detail` what only interests someone who checks the sources.
 */
export async function fillArchive(sources, { data = DATA, onlyList = false, log = console.log, detail = log } = {}) {
  const store = join(data, 'archive');
  const records = [...(await listRecords(CLEANED)), ...(await listRecords(RAW))];
  records.sort((a, b) => (a.date < b.date ? -1 : 1));
  log(`Reading ${records.length} catalogues, from ${records[0]?.date} to ${records.at(-1)?.date}.`);
  const refusals = new Set();
  const found = new Map(sources.map(({ id }) => [id, []]));
  for (const record of records) {
    const rows = readCsv(String(await readBody(await get(`${API}/${record.record}/files/catalog.csv/content`))));
    for (const source of sources) {
      const { copies, refused } = findCopies(source, { ...record, rows });
      found.get(source.id).push(...copies);
      for (const { date, reason } of refused) refusals.add(`not used ${source.id}, archive of ${date}: ${reason}`);
    }
  }
  for (const refusal of refusals) detail(refusal);

  const missing = [];
  for (const [id, copies] of found) {
    const chosen = chooseCopies(copies);
    if (chosen.length === 0) detail(`none     ${id}: no copy we may use`);
    for (const copy of chosen) {
      const saved = await isSaved(store, copy);
      if (!saved) missing.push(copy);
      const note = copy.isDateKnown ? '' : ', date of the archive: the file has none';
      detail(`${saved ? 'present ' : 'missing '} ${id} ${copy.date}, ${megabytes([copy])}${note}`);
    }
  }
  log(`${missing.length} copies to download, ${megabytes(missing)}.`);
  if (onlyList) return [];

  const failed = [];
  for (const copy of missing) {
    try {
      await save(store, copy);
      log(`ok   ${copy.id} ${copy.date}: ${megabytes([copy])}, saved`);
    } catch (error) {
      if (error instanceof RefusedError) throw error;
      log(`FAIL ${copy.id} ${copy.date}: ${error.message}`);
      failed.push(copy);
    }
  }
  return failed;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const sources = await chooseSources(args.filter((a) => a !== '--list'));
  try {
    const failed = await fillArchive(sources, { onlyList: args.includes('--list') });
    process.exitCode = failed.length > 0 ? 1 : 0;
  } catch (error) {
    if (!(error instanceof RefusedError)) throw error;
    console.error(error.message);
    process.exitCode = 1;
  }
}
