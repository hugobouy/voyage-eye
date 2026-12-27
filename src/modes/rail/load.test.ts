import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import type { Call, LngLat } from '../../core/journey.ts';
import { loadRailPathFinder } from './load.ts';

const folder = mkdtempSync(join(tmpdir(), 'rail-'));
afterAll(() => rmSync(folder, { recursive: true }));

function fileWith(name: string, text: string): string {
  const file = join(folder, name);
  writeFileSync(file, text);
  return file;
}

const callAt = (position: LngLat): Call => ({ station: { id: '', name: '', position, timeZone: 'UTC' } });

test('finds paths on the railway of a file', async () => {
  const finder = await loadRailPathFinder(fileWith('ways.opl', 'w1 Trailway=rail Nn1x0y0,n2x0.004y0\n'));
  const path = await finder.find([callAt([0, 0]), callAt([0.004, 0])]);
  expect(path.line).toEqual([
    [0, 0],
    [0.004, 0],
  ]);
});

test('rejects when the file is missing or has no railway', async () => {
  await expect(loadRailPathFinder(join(folder, 'missing.opl'))).rejects.toThrow('ENOENT');
  await expect(loadRailPathFinder(fileWith('empty.opl', ''))).rejects.toThrow('No railway');
});
