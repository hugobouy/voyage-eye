import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import type { Call, LngLat } from '../../core/journey.ts';
import { hasRailNetwork, loadRailPathFinder } from './load.ts';

const folder = mkdtempSync(join(tmpdir(), 'rail-'));
afterAll(() => rmSync(folder, { recursive: true }));

function fileWith(name: string, text: string): string {
  const file = join(folder, name);
  writeFileSync(file, text);
  return file;
}

const callAt = (position: LngLat): Call => ({ station: { id: '', name: '', position, timeZone: 'UTC' } });

test('says whether there is a rail network', async () => {
  expect(await hasRailNetwork(join(folder, 'missing', 'ways.opl'))).toBe(false);
  expect(await hasRailNetwork(fileWith('empty.opl', ''))).toBe(false);
  expect(await hasRailNetwork(fileWith('some.opl', 'w1'))).toBe(true);
});

test('finds paths on the railway of a file', async () => {
  const finder = await loadRailPathFinder(fileWith('ways.opl', 'w1 Trailway=rail Nn1x0y0,n2x0.004y0\n'));
  const path = await finder.find([callAt([0, 0]), callAt([0.004, 0])]);
  expect(path.line).toEqual([
    [0, 0],
    [0.004, 0],
  ]);
});

test('knows from the file where trains change gauge', async () => {
  const ways = 'w1 Tgauge=1435,railway=rail Nn1x0y0,n2x0.01y0\nw2 Tgauge=1668,railway=rail Nn2x0.01y0,n3x0.02y0\n';
  const ends = [callAt([0, 0]), callAt([0.02, 0])];
  const finder = await loadRailPathFinder(fileWith('changer.opl', `n2 Trailway=gauge_conversion\n${ways}`));
  expect((await finder.find(ends)).line.at(-1)).toEqual([0.02, 0]);
  const without = await loadRailPathFinder(fileWith('no-changer.opl', ways));
  await expect(without.find(ends)).rejects.toThrow('No connection');
});

test('rejects when the file is missing or has no railway', async () => {
  await expect(loadRailPathFinder(join(folder, 'missing.opl'))).rejects.toThrow('ENOENT');
  await expect(loadRailPathFinder(fileWith('empty.opl', ''))).rejects.toThrow('No railway');
});
