import { expect, test } from 'vitest';
import { createCoverage } from './coverage.ts';

const saved = { first: '2026-01-19', last: '2026-12-28' };
const timetables = [
  { name: 'Rapide', domesticIn: ['FR'], internationalIn: ['DE', 'CH'], savedDays: async () => saved },
  { name: 'Tunnel', domesticIn: [], internationalIn: ['FR', 'GB'], savedDays: async () => undefined },
];
const missing = [{ country: 'GB', name: 'British trains', reason: 'not read yet' }];
const regions = [
  { extract: 'france', country: 'FR' },
  { extract: 'germany/west', country: 'DE', part: 'the west' },
];

test('says for each country which timetables, gaps and railways there are', async () => {
  const nothing = { domestic: [], international: [], missing: [], hasRailways: false, railwaysOnlyIn: [] };
  expect(await createCoverage(timetables, missing, regions, async () => true)()).toEqual({
    countries: [
      { ...nothing, country: 'FR', domestic: ['Rapide'], international: ['Tunnel'], hasRailways: true },
      {
        ...nothing,
        country: 'GB',
        international: ['Tunnel'],
        missing: [{ name: 'British trains', reason: 'not read yet' }],
      },
      { ...nothing, country: 'DE', international: ['Rapide'], hasRailways: true, railwaysOnlyIn: ['the west'] },
      { ...nothing, country: 'CH', international: ['Rapide'] },
    ],
    timetables: [{ name: 'Rapide', saved }, { name: 'Tunnel' }],
    hasRailNetwork: true,
  });
});
