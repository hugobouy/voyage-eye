import { expect, it } from 'vitest';
import { DEFAULT_FORMAT, formatDistance } from '../core/format.ts';
import type { Leg } from '../core/journey.ts';
import { credits } from './credits.ts';
import { counterText, trainTexts } from './texts.ts';
import { arrivalAt, metresAt, type Span, shareTime, stopOpacity, textOpacities } from './timeline.ts';

const leg: Leg = {
  mode: 'rail',
  serviceName: 'TGV INOUI 6607',
  operator: 'SNCF',
  serviceDate: '2026-12-17',
  calls: [{ station: { id: 'trainline:1', name: 'Paris', position: [2.37, 48.84], timeZone: 'Europe/Paris' } }],
  provenance: { kind: 'manual', sourceId: 'manual' },
};

/** When the only leg of a journey is travelled. */
const [span] = shareTime([100], [], 8) as [Span];

it('names the operator only when the name of the train does not', () => {
  expect(trainTexts(leg)).toEqual(['TGV INOUI 6607', 'SNCF']);
  expect(trainTexts({ ...leg, serviceName: 'Eurostar 9018', operator: 'EUROSTAR' })).toEqual(['Eurostar 9018']);
});

it('does not give the length of an indicative line as exact', () => {
  const path = { line: [], passes: [], distance: 105_400 };
  expect(counterText(path, 105_400, DEFAULT_FORMAT)).toBe('105 km');
  expect(counterText({ ...path, isIndicative: true }, 105_400, DEFAULT_FORMAT)).toBe('About 105 km');
});

it('counts from zero to the distance of the path', () => {
  expect(
    [0, 30, 240, 400, 479].map((frame) => formatDistance(metresAt(1_234_567, span, frame), DEFAULT_FORMAT)),
  ).toEqual(['0 km', '0 km', expect.stringMatching(/^\d{3} km$/), '1,235 km', '1,235 km']);
});

it('shows the texts first, and a stop once the train is there', () => {
  expect(textOpacities(0)).toEqual({ title: 0, details: 0, distance: 0 });
  expect(textOpacities(70)).toEqual({ title: 1, details: 1, distance: 1 });
  const passed = Array.from({ length: 480 }, (_, frame) => frame).findIndex(
    (frame) => metresAt(100, span, frame) >= 50,
  );
  expect(arrivalAt(50, 100, span, true)).toBe(passed);
  expect(stopOpacity(passed, passed)).toBe(0);
  expect(stopOpacity(passed, passed + 12)).toBeCloseTo(0.5);
  expect(stopOpacity(passed, 479)).toBe(1);
});

it('credits every source, and does not claim that the train ran there', () => {
  const text = credits({
    legs: [{ leg, path: { line: [], distance: 749_917, passes: [] } }],
    from: 'Paris',
    to: 'Marseille',
    look: 'atlas',
    length: 'normal',
    hiddenTexts: [],
    format: DEFAULT_FORMAT,
  });
  expect(text).toContain('Paris to Marseille, 17 December 2026, TGV INOUI 6607, SNCF');
  for (const source of ['OpenStreetMap contributors', 'OpenFreeMap', 'OpenMapTiles', 'CC BY 4.0', 'Trainline']) {
    expect(text).toContain(source);
  }
  expect(text).toContain('not a record');
});
