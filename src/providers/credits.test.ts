import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { createGtfsSources } from './gtfs/source.ts';
import { createNetexSources } from './netex/source.ts';

const feeds = [...createGtfsSources([]), ...createNetexSources([])];
/** Who, licence, words and addresses. */
const partsOf = (credit: string) => credit.split(/, | \(|\)/).filter(Boolean);

test.each(feeds)('the page of full credits has all of the credit of $name', async ({ credit, shortCredit = '' }) => {
  const page = await readFile(join(import.meta.dirname, '../../docs/credits.md'), 'utf8');
  const parts = [...partsOf(credit), ...partsOf(shortCredit)];
  // All in the same row: another timetable can have the same licence.
  const rows = page.split('\n').filter((line) => line.startsWith('|') && parts.every((part) => line.includes(part)));
  expect(rows).toHaveLength(1);
});

test('the short credit of Renfe keeps the words that its sources ask for', () => {
  const short = feeds.find(({ name }) => name === 'Renfe')?.shortCredit;
  expect(short).toContain('Origen de los datos: Renfe Operadora');
  expect(short).toContain('data processed: Powered by MITRAMS, https://www.transportes.gob.es');
});
