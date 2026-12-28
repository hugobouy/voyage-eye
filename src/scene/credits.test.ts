import { expect, test } from 'vitest';
import type { Leg, Provenance } from '../core/journey.ts';
import { credits } from './credits.ts';

const creditsFor = (provenance: Provenance) =>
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
    });
  expect(ferry('port:1', 'port:2')).toContain('(about 106 km) is only indicative');
  expect(ferry('port:1', 'port:2')).not.toMatch(/Trainline|train ran/);
  expect(ferry('port:1', '1234')).toContain('Trainline');
});
