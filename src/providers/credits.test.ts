import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import type { Timetable } from '../core/timetable.ts';
import { FEEDS as GTFS_FEEDS } from './gtfs/feeds.ts';
import { FEEDS as NETEX_FEEDS } from './netex/feeds.ts';

type Credited = NonNullable<Timetable['credits']> & { name: string; archiveCredits?: Timetable['credits'] };
const feeds: Credited[] = [...GTFS_FEEDS, ...NETEX_FEEDS];
/** With the credits of the copies from the archive, when they are different. */
const all = feeds.flatMap(({ name, archiveCredits, ...feed }) => [
  { name, ...feed },
  ...(archiveCredits ? [{ name: `${name} in the archive`, ...archiveCredits }] : []),
]);
/** Who, licence, words and addresses. */
const partsOf = (credit: string) => credit.split(/, | \(|\)/).filter(Boolean);

test.each(all)('the page of full credits has all of the credit of $name', async ({ credit, shortCredit = '' }) => {
  const page = await readFile(join(import.meta.dirname, '../../docs/credits.md'), 'utf8');
  const parts = [...partsOf(credit), ...partsOf(shortCredit)];
  // All in the same row: another timetable can have the same licence.
  const rows = page.split('\n').filter((line) => line.startsWith('|') && parts.every((part) => line.includes(part)));
  expect(rows).toHaveLength(1);
});

test('the credits of Renfe have the words that each source asks for', () => {
  const renfe = feeds.find(({ name }) => name === 'Renfe');
  const [ours, archive] = [renfe, renfe?.archiveCredits].map((from) => [from?.credit, from?.shortCredit]);
  for (const text of [...(ours ?? []), ...(archive ?? [])])
    expect(text).toContain('Origen de los datos: Renfe Operadora');
  for (const text of ours ?? []) expect(text).not.toMatch(/archive|MITRAMS/);
  for (const text of archive ?? []) {
    expect(text).toContain('data processed: Powered by MITRAMS, https://www.transportes.gob.es');
  }
});
