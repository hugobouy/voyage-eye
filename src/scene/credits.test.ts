import { expect, test } from 'vitest';
import { DEFAULT_FORMAT } from '../core/format.ts';
import type { Leg, Provenance } from '../core/journey.ts';
import { credits } from './credits.ts';

const creditsFor = (provenance: Provenance, format = DEFAULT_FORMAT) =>
  credits({
    legs: [
      {
        leg: { mode: 'rail', serviceName: 'TGV INOUI 6607', serviceDate: '2026-12-17', calls: [], provenance },
        path: { line: [], distance: 430_000, passes: [] },
      },
    ],
    from: 'Paris',
    to: 'Lyon',
    look: 'atlas',
    format,
  });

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
      'Timetable: Feed, ODbL, saved on 10 December 2026',
    ].join('\n'),
  );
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
