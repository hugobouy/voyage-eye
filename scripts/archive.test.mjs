import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fillArchive } from './archive.mjs';

const source = { id: 'feed', archive: { name: 'feed', urls: ['https://feed.test/'] } };
const good = Buffer.from('first');
const sha256 = createHash('sha256').update(good).digest('hex');
const CATALOGUE = `archive_filename,source_url,source_last_modified,feed_format,shard_file,sha256,offset,length
feed.1,https://feed.test/,2026-01-02T00:00:00,gtfs,shard,${sha256},0,5
feed.2,https://feed.test/,2026-02-03T00:00:00,gtfs,shard,not-this-one,5,5
`;

let data;
let ranges;
beforeEach(async () => {
  data = await mkdtemp(join(tmpdir(), 'archive-'));
  ranges = [];
  // The pauses between two requests.
  vi.stubGlobal('setTimeout', (run) => setImmediate(run));
  vi.stubGlobal('fetch', async (url, { headers }) => {
    if (headers.range) {
      ranges.push(headers.range);
      return new Response(good, { status: 206 });
    }
    if (url.endsWith('catalog.csv/content')) return new Response(CATALOGUE);
    const hits = url.includes('24837569') ? [{ id: 1, metadata: { title: 'Archive (2026-03-04)' } }] : [];
    return Response.json({ hits: { hits }, links: {} });
  });
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await rm(data, { recursive: true });
});

test('goes on after a damaged copy, and asks again only for that one', async () => {
  const fill = () => fillArchive([source], { data, log: () => {} });
  expect(await fill()).toMatchObject([{ id: 'feed', date: '2026-02-03' }]);
  expect(await readFile(join(data, 'archive', 'feed', '2026-01-02', 'gtfs.zip'))).toEqual(good);
  expect(ranges).toEqual(['bytes=0-4', 'bytes=5-9']);

  ranges = [];
  expect(await fill()).toHaveLength(1);
  expect(ranges).toEqual(['bytes=5-9']);
});

test('asks again when Zenodo is overloaded, but not for ever', async () => {
  const answer = fetch;
  let left = 2;
  let asked = 0;
  vi.stubGlobal('fetch', async (url, options) => {
    asked++;
    return left-- > 0 ? new Response(null, { status: 504 }) : answer(url, options);
  });
  expect(await fillArchive([source], { data, log: () => {} })).toHaveLength(1);

  left = Number.POSITIVE_INFINITY;
  asked = 0;
  await expect(fillArchive([source], { data, log: () => {} })).rejects.toThrow('HTTP 504');
  expect(asked).toBe(3);
});
