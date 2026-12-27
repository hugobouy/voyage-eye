import { expect, test } from 'vitest';
import type { Provenance } from '../core/journey.ts';
import { credits } from './credits.ts';

const creditsFor = (provenance: Provenance) =>
  credits({
    journey: { mode: 'rail', serviceName: 'TGV INOUI 6607', serviceDate: '2026-12-17', calls: [], provenance },
    path: { line: [], distance: 430_000, passes: [] },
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
