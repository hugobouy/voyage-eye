// Fills data/archive/<source>/<date>/ with past timetables from the Transitous archive (https://zenodo.org/records/24858425),
// for journeys made before the first daily copy. What is already there is never changed.
// Usage: node scripts/archive.mjs [--list] [source-id ...]
// --list shows what would be downloaded, and stops there.
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chooseCopies, findCopies, readCsv } from './archive-catalog.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const store = join(root, 'data', 'archive');
const API = 'https://zenodo.org/api/records';
/** The archive is two series of monthly records: the files as published, and those cleaned by Transitous. */
const RAW = '24841930';
const CLEANED = '24837569';
const TIMEOUT_MS = 300_000;
const PAUSE_MS = 1_000;

const all = JSON.parse(await readFile(join(root, 'scripts', 'sources.json'), 'utf8'));
const args = process.argv.slice(2);
const onlyList = args.includes('--list');
const wanted = args.filter((a) => a !== '--list');
const unknown = wanted.filter((id) => !all.some((s) => s.id === id));
if (unknown.length) {
  console.error(`Unknown source: ${unknown.join(', ')}`);
  process.exit(2);
}
const sources = wanted.length ? all.filter((s) => wanted.includes(s.id)) : all;

/** One request at a time, with a pause: Zenodo is a free public service. */
async function get(url, headers = {}) {
  await new Promise((r) => setTimeout(r, PAUSE_MS));
  const res = await fetch(url, {
    headers: { 'user-agent': 'timetable-archive/0.1', ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 429 || res.status === 403) {
    console.error(`Zenodo refuses more requests (HTTP ${res.status}). Try again later: what is saved is kept.`);
    process.exit(1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res;
}

async function listRecords(series) {
  const records = [];
  let url = `${API}?q=conceptrecid:${series}&all_versions=true&size=25`;
  while (url) {
    const page = await (await get(url)).json();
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

async function isSaved({ id, date }) {
  try {
    return (await readdir(join(store, id, date))).some((name) => /\.(zip|gz)$/.test(name));
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

async function save({ id, date, file, record, shard, offset, length, sha256 }) {
  const url = `${API}/${record}/files/${encodeURIComponent(shard)}/content`;
  const res = await get(url, { range: `bytes=${offset}-${offset + length - 1}` });
  if (res.status !== 206) {
    await res.body.cancel();
    throw new Error('the server did not give the requested part of the file');
  }
  const body = Buffer.from(await res.arrayBuffer());
  if (createHash('sha256').update(body).digest('hex') !== sha256) throw new Error('the file is damaged');
  const target = join(store, id, date, file);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(`${target}.part`, body);
  await rename(`${target}.part`, target);
}

const megabytes = (copies) => `${(copies.reduce((sum, { length }) => sum + length, 0) / 1e6).toFixed(1)} MB`;

const records = [...(await listRecords(CLEANED)), ...(await listRecords(RAW))];
records.sort((a, b) => (a.date < b.date ? -1 : 1));
console.log(`Reading ${records.length} catalogues, from ${records[0]?.date} to ${records.at(-1)?.date}.`);
const refusals = new Set();
const found = new Map(sources.map(({ id }) => [id, []]));
for (const record of records) {
  const rows = readCsv(await (await get(`${API}/${record.record}/files/catalog.csv/content`)).text());
  for (const source of sources) {
    const { copies, refused } = findCopies(source, { ...record, rows });
    found.get(source.id).push(...copies);
    for (const { date, reason } of refused) refusals.add(`not used ${source.id}, archive of ${date}: ${reason}`);
  }
}
for (const refusal of refusals) console.log(refusal);

const missing = [];
for (const [id, copies] of found) {
  const chosen = chooseCopies(copies);
  if (chosen.length === 0) console.log(`none     ${id}: no copy we may use`);
  for (const copy of chosen) {
    const saved = await isSaved(copy);
    if (!saved) missing.push(copy);
    const note = copy.isDateKnown ? '' : ', date of the archive: the file has none';
    console.log(`${saved ? 'present ' : 'missing '} ${id} ${copy.date}, ${megabytes([copy])}${note}`);
  }
}
console.log(`${missing.length} copies to download, ${megabytes(missing)}.`);

if (!onlyList) {
  for (const copy of missing) {
    try {
      await save(copy);
      console.log(`ok   ${copy.id} ${copy.date}: ${megabytes([copy])}, saved`);
    } catch (error) {
      console.log(`FAIL ${copy.id} ${copy.date}: ${error.message}`);
      process.exitCode = 1;
    }
  }
}
