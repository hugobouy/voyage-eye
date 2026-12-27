// Saves today's copy of every timetable feed to data/snapshots/<source>/<date>/.
// Identical content is not stored twice; every run is logged in index.jsonl.
// Usage: node scripts/snapshot.mjs [--missing] [source-id ...]
// --missing skips sources already fetched today (UTC), so it is cheap to run several times a day.
import { createHash } from 'node:crypto';
import { appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const store = join(root, 'data', 'snapshots');
const TIMEOUT_MS = 120_000;
const ATTEMPTS = 3;

const all = JSON.parse(await readFile(join(root, 'scripts', 'sources.json'), 'utf8'));
const args = process.argv.slice(2);
const onlyMissing = args.includes('--missing');
const wanted = args.filter((a) => a !== '--missing');
const unknown = wanted.filter((id) => !all.some((s) => s.id === id));
if (unknown.length) {
  console.error(`Unknown source: ${unknown.join(', ')}`);
  process.exit(2);
}
const sources = wanted.length ? all.filter((s) => wanted.includes(s.id)) : all;

async function download(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'user-agent': 'timetable-snapshot/0.1' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (error) {
      if (attempt === ATTEMPTS) throw error;
      await new Promise((r) => setTimeout(r, attempt * 5_000));
    }
  }
}

// Servers sometimes answer 200 with an error page, so check the file signature.
function assertArchive(body, file) {
  const magic = file.endsWith('.zip') ? [0x50, 0x4b, 0x03, 0x04] : [0x1f, 0x8b];
  if (!magic.every((byte, i) => body[i] === byte)) throw new Error('not a valid archive');
}

async function lastEntry(dir) {
  try {
    const lines = (await readFile(join(dir, 'index.jsonl'), 'utf8')).trim().split('\n');
    return JSON.parse(lines.at(-1));
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

async function snapshot({ id, url, file }) {
  const dir = join(store, id);
  const last = await lastEntry(dir);
  const today = new Date().toISOString().slice(0, 10);
  if (onlyMissing && last?.fetchedAt.startsWith(today)) return 'already fetched today';

  const body = await download(url);
  assertArchive(body, file);
  const sha256 = createHash('sha256').update(body).digest('hex');
  const fetchedAt = new Date().toISOString();
  const unchanged = last?.sha256 === sha256;
  if (!unchanged) {
    // The time keeps two different files from the same day apart.
    const target = join(dir, fetchedAt.slice(0, 10), `${fetchedAt.slice(11, 19).replaceAll(':', '')}-${file}`);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(`${target}.part`, body);
    await rename(`${target}.part`, target);
  }
  await appendFile(
    join(dir, 'index.jsonl'),
    `${JSON.stringify({ fetchedAt, sha256, bytes: body.length, unchanged, url })}\n`,
  );
  return `${(body.length / 1e6).toFixed(1)} MB${unchanged ? ', unchanged' : ', saved'}`;
}

const results = await Promise.allSettled(sources.map(snapshot));
if (onlyMissing) console.log(`--- ${new Date().toISOString()}`);
results.forEach((r, i) => {
  const ok = r.status === 'fulfilled';
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${sources[i].id}: ${ok ? r.value : r.reason.message}`);
});
process.exitCode = results.some((r) => r.status === 'rejected') ? 1 : 0;
