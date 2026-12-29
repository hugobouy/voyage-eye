import { expect, test } from 'vitest';
import page from '../../docs/credits.md?raw';
import { DEFAULT_FORMAT } from '../core/format.ts';
import type { Leg, Provenance } from '../core/journey.ts';
import type { VideoText } from '../core/video.ts';
import { credits, shortCredits } from './credits.ts';
import type { VideoProject } from './project.ts';

const projectWith = (...provenances: Provenance[]): VideoProject => ({
  format: DEFAULT_FORMAT,
  legs: provenances.map((provenance) => ({
    leg: { mode: 'rail', serviceName: 'TGV INOUI 6607', serviceDate: '2026-12-17', calls: [], provenance },
    path: { line: [], distance: 430_000, passes: [] },
  })),
  from: 'Paris',
  to: 'Lyon',
  look: 'atlas',
  length: 'normal',
  hiddenTexts: [],
});
const creditsFor = (provenance: Provenance, format = DEFAULT_FORMAT) => credits({ ...projectWith(provenance), format });

test('credits the timetable, when the journey comes from one', () => {
  const scheduled = creditsFor({
    kind: 'scheduled',
    sourceId: 'feed',
    snapshotDate: '2026-12-10',
    credit: 'Feed, ODbL, https://example.org',
  });
  expect(scheduled).toContain('Timetable: Feed, ODbL, https://example.org, saved on 10 December 2026');
  expect(creditsFor({ kind: 'manual', sourceId: 'manual' })).not.toContain('Timetable');
});

test('says when the line is only indicative, and credits stations only when there are some', () => {
  const at = (id: string): Leg['calls'][number] => ({
    station: { id, name: id, position: [-4.62, 53.31], timeZone: 'Europe/London' },
  });
  const ferry = (...ids: string[]) =>
    credits({
      legs: [
        {
          leg: {
            mode: 'ferry',
            serviceName: 'Ulysses',
            serviceDate: '2026-12-17',
            calls: ids.map(at),
            provenance: { kind: 'manual', sourceId: 'manual' },
          },
          path: { line: [], distance: 106_000, passes: [], isIndicative: true },
        },
      ],
      from: 'Holyhead',
      to: 'Dublin',
      look: 'atlas',
      length: 'normal',
      hiddenTexts: [],
      format: DEFAULT_FORMAT,
    });
  expect(ferry('port:1', 'port:2')).toContain('(about 106 km) is only indicative');
  expect(ferry('port:1', 'port:2')).not.toMatch(/Trainline|train ran/);
  expect(ferry('port:1', '1234')).toContain('Trainline');
});

test('keeps the text of a journey with one leg', () => {
  const text = creditsFor({ kind: 'scheduled', sourceId: 'feed', snapshotDate: '2026-12-10', credit: 'Feed, ODbL' });
  expect(text).toBe(
    [
      'Paris to Lyon, 17 December 2026, TGV INOUI 6607',
      'The route shown (430 km) is the most likely line. It was calculated, and is not a record of where the train ran.',
      '',
      'Map data: © OpenStreetMap contributors, ODbL, https://www.openstreetmap.org/copyright',
      'Map: OpenFreeMap, https://openfreemap.org, © OpenMapTiles, https://openmaptiles.org. Design CC BY 4.0, https://creativecommons.org/licenses/by/4.0/, colours changed.',
      'More about the sources and their licences: https://github.com/hugobouy/voyage-eye/blob/main/docs/credits.md',
      'Timetable: Feed, ODbL, saved on 10 December 2026',
    ].join('\n'),
  );
});

test.each([1, 2])('does not tell what is hidden in the video, but keeps every source, with legs: %i', (count) => {
  const provenance: Provenance = {
    kind: 'scheduled',
    sourceId: 'feed',
    snapshotDate: '2026-12-10',
    credit: 'Feed, ODbL',
  };
  const project = projectWith(...Array<Provenance>(count).fill(provenance));
  const hiding = (...hiddenTexts: VideoText[]) => credits({ ...project, hiddenTexts });
  const [date, train, distance] = ['17 December 2026', 'TGV INOUI 6607', '430 km'] as const;
  const shown = (text: string) => [date, train, distance].filter((part) => text.includes(part));
  expect(shown(hiding('made-with'))).toEqual([date, train, distance]);
  expect(shown(hiding('date'))).toEqual([train, distance]);
  expect(shown(hiding('train'))).toEqual([date, distance]);
  expect(shown(hiding('distance'))).toEqual([date, train]);

  const least = hiding('date', 'train', 'distance');
  expect(shown(least)).toEqual([]);
  // Nothing is left of the places they had.
  expect(least).not.toMatch(/, ,|,\n|\(\)/);
  const sources = (text: string) => text.slice(text.indexOf('\n\n'));
  expect(sources(least)).toBe(sources(credits(project)));
  expect(least).toContain('Timetable: Feed, ODbL, saved on 10 December 2026');
  expect(least).toContain('most likely');
});

test('writes dates and distances as the project says', () => {
  const text = creditsFor(
    { kind: 'scheduled', sourceId: 'feed', snapshotDate: '2026-12-10', credit: 'Feed, ODbL' },
    { date: 'month-first', distance: 'mi' },
  );
  expect(text).toContain('Paris to Lyon, December 17, 2026, TGV');
  expect(text).toContain('The route shown (267 mi)');
  expect(text).toContain('saved on December 10, 2026');
  expect(text).not.toMatch(/ km|17 December/);
});

test('lists each leg, and each source once', () => {
  const call = (name: string): Leg['calls'][number] => ({
    station: { id: name, name, position: [0, 45], timeZone: 'Europe/Paris' },
  });
  const leg = (from: string, to: string, change: Partial<Leg>): Leg => ({
    mode: 'rail',
    serviceName: 'TGV 1',
    serviceDate: '2026-12-17',
    calls: [call(from), call(to)],
    provenance: { kind: 'scheduled', sourceId: 'feed', snapshotDate: '2026-12-10', credit: 'Feed, ODbL' },
    ...change,
  });
  const path = { line: [], distance: 430_000, passes: [] };
  const lines = credits({
    legs: [
      { leg: leg('Paris', 'Dijon', {}), path },
      {
        leg: leg('Dijon', 'Beaune', {
          mode: 'bus',
          serviceName: 'Bus',
          serviceDate: '2026-12-18',
          provenance: { kind: 'manual', sourceId: 'manual' },
        }),
        path: { ...path, distance: 36_000, isIndicative: true },
      },
      {
        leg: leg('Beaune', 'Lyon', {
          provenance: { kind: 'scheduled', sourceId: 'feed', snapshotDate: '2026-12-11', credit: 'Feed, ODbL' },
        }),
        path,
      },
    ],
    from: 'Paris',
    to: 'Lyon',
    look: 'atlas',
    length: 'normal',
    hiddenTexts: [],
    format: DEFAULT_FORMAT,
  }).split('\n');
  expect(lines.slice(0, 6)).toEqual([
    'Paris to Lyon',
    '1. Paris to Dijon, 17 December 2026, TGV 1 (from a timetable; solid line, 430 km)',
    '2. Dijon to Beaune, 18 December 2026, Bus (entered by hand; dashed line, about 36 km)',
    '3. Beaune to Lyon, 17 December 2026, TGV 1 (from a timetable; solid line, 430 km)',
    'Solid lines are the most likely route. They were calculated, and are not a record of where the trains ran.',
    'Dashed lines are only indicative. They join the stops, and are not the real route.',
  ]);
  expect(lines.filter((line) => line.startsWith('Timetable'))).toEqual([
    'Timetable: Feed, ODbL, saved on 10 December 2026 and 11 December 2026',
  ]);
  expect(lines.filter((line) => line.startsWith('Stations'))).toHaveLength(1);
});

const byHand: Provenance = { kind: 'manual', sourceId: 'manual' };
const fromFeed: Provenance = {
  kind: 'scheduled',
  sourceId: 'feed',
  snapshotDate: '2026-12-10',
  credit: 'Feed, ODbL, https://example.org',
  shortCredit: 'Feed',
};
/** What every short text starts with. */
const common = [
  'Map: © OpenStreetMap contributors, https://www.openstreetmap.org/copyright, © OpenMapTiles, https://openmaptiles.org',
  'Full credits, and what the lines mean: https://github.com/hugobouy/voyage-eye/blob/main/docs/credits.md',
];

test('the short text has the map, a link to the full credits, then each timetable with its dates', () => {
  expect(shortCredits(projectWith(byHand)).split('\n')).toEqual(common);
  const later = { ...fromFeed, snapshotDate: '2026-12-11' };
  expect(shortCredits(projectWith(fromFeed, byHand, later)).split('\n')).toEqual([
    ...common,
    'Timetable: Feed, saved on 10 December 2026 and 11 December 2026',
  ]);
});

test('the short text keeps the full credit of a timetable that has no short one, as in older journeys', () => {
  const { shortCredit: _, ...older } = fromFeed;
  expect(shortCredits(projectWith(older)).split('\n')).toEqual([
    ...common,
    'Timetable: Feed, ODbL, https://example.org, saved on 10 December 2026',
  ]);
});

// The credits of the timetables are compared in src/providers/credits.test.ts.
test('the page of full credits has all that the full text says of the map, the stations and the lines', () => {
  const station = { id: '1', name: 'Paris', position: [2.37, 48.84] as [number, number], timeZone: 'Europe/Paris' };
  const project = projectWith(byHand, byHand);
  const [solid, dashed] = project.legs.map(({ leg, path }, index) => ({
    leg: { ...leg, calls: [{ station }] },
    path: { ...path, isIndicative: index === 1 },
  }));
  if (!solid || !dashed) throw new Error('Two legs expected');
  const lines = credits({ ...project, legs: [solid, dashed] })
    .split('\n')
    // The title, the two legs and the empty line are about this journey only.
    .filter((line) => /^(Solid|Dashed|Map|Stations)/.test(line));
  expect(lines).toHaveLength(5);
  const parts = lines
    .flatMap((line) => line.replace(/^[A-Z][a-z ]+: /, '').split(/, |\. (?:Design )?|\.$/))
    .filter(Boolean);
  for (const part of parts) expect(page).toContain(part);
});
