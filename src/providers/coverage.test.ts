import { expect, test } from 'vitest';
import { createGtfsSources } from './gtfs/source.ts';
import { createNetexSources } from './netex/source.ts';

const timetables = [...createGtfsSources([]), ...createNetexSources([])];
const inside = (country: string) =>
  timetables.filter(({ domesticIn }) => domesticIn.includes(country)).map(({ name }) => name);

// As found in the copies: docs/in-depth/data-sources.md.
test('knows the foreign companies with trains inside a country', () => {
  expect(inside('FR')).toEqual(['SNCF', 'Trenitalia France', 'Trenitalia']);
  expect(inside('ES')).toEqual(['Renfe', 'Renfe international']);
  expect(inside('IT')).toEqual(['Trenitalia', 'Italo']);
});

test.each(timetables)('$name gives each country once', ({ domesticIn, internationalIn }) => {
  const countries = [...domesticIn, ...internationalIn];
  expect(new Set(countries).size).toBe(countries.length);
});
