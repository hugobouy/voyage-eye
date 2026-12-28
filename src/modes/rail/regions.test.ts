import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { RAIL_REGIONS } from './regions.ts';

test('lists the regions that the script prepares', async () => {
  const script = await readFile(join(import.meta.dirname, '../../../scripts/rail-network.sh'), 'utf8');
  const prepared = /^regions='\n([^']+)\n'/m.exec(script)?.[1]?.split('\n');
  expect(RAIL_REGIONS.map(({ extract }) => extract)).toEqual(prepared);
});
