import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { describe as describeFile, pack } from './pack-rail-network.mjs';
import { installRailFile, railFileState } from './rail-file.mjs';

const ways = Buffer.from('w1 Trailway=rail Nn1x2.1y48.1,n2x2.2y48.2\n');
const packed = pack(ways);
const network = describeFile('2026-01-02', ways, packed);

let data;
beforeEach(async () => {
  data = await mkdtemp(join(tmpdir(), 'rail-'));
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await rm(data, { recursive: true });
});

const serve = (body) => vi.stubGlobal('fetch', async () => new Response(body));
const files = () => readdir(join(data, 'rail'));

test('the same tracks give the same file, with its own address on GitHub', () => {
  expect(pack(ways).equals(packed)).toBe(true);
  expect(network.url).toMatch(/\/rail-network-2026-01-02\/rail-network-2026-01-02\.opl\.gz$/);
});

test('downloads, checks and unpacks the file, and leaves nothing else', async () => {
  serve(packed);
  expect(await railFileState(data, network)).toBe('missing');
  await installRailFile(data, network);
  expect(await readFile(join(data, 'rail', 'ways.opl'))).toEqual(ways);
  expect(await files()).toEqual(['ways.opl']);
  expect(await railFileState(data, network)).toBe('current');
});

test('takes the file from this computer, checked the same way', async () => {
  const from = join(data, 'mine.gz');
  await writeFile(from, packed);
  await installRailFile(data, network, { from });
  expect(await railFileState(data, network)).toBe('current');
  await writeFile(from, pack(Buffer.from('another file')));
  await expect(installRailFile(data, network, { from })).rejects.toThrow('wrong SHA-256');
  expect(await readFile(from)).toEqual(pack(Buffer.from('another file')));
});

test('a wrong or too large download changes nothing', async () => {
  await mkdir(join(data, 'rail'));
  await writeFile(join(data, 'rail', 'ways.opl'), 'made here');
  expect(await railFileState(data, network)).toBe('other');
  serve(packed.subarray(1));
  await expect(installRailFile(data, network)).rejects.toThrow('wrong SHA-256');
  serve(Buffer.concat([packed, packed]));
  await expect(installRailFile(data, network)).rejects.toThrow('larger than expected');
  expect(await files()).toEqual(['ways.opl']);
  expect(await readFile(join(data, 'rail', 'ways.opl'), 'utf8')).toBe('made here');
});
