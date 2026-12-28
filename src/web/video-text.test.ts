import { describe, expect, it } from 'vitest';
import { DEFAULT_FORMAT } from '../core/format.ts';
import type { Leg } from '../core/journey.ts';
import { formatTime, nameError, progressText, videoFileName } from './video-text.ts';

const leg: Leg = {
  mode: 'rail',
  operator: 'Eurostar',
  serviceName: 'Eurostar 9025',
  serviceDate: '2026-12-17',
  calls: [],
  provenance: { kind: 'manual', sourceId: 'manual' },
};

const look = 'night';
const format = DEFAULT_FORMAT;
const legs = [{ leg, path: { line: [], distance: 0, passes: [] } }];

describe('file name', () => {
  it('gives the date, the operator, both names and the look', () => {
    expect(videoFileName({ legs, from: 'Paris', to: 'London', look, format })).toBe(
      '2026-12-17-eurostar-paris-london-night.mp4',
    );
  });

  it('uses the train when the operator is unknown', () => {
    const { operator, ...withoutOperator } = leg;
    expect(
      videoFileName({
        legs: legs.map(({ path }) => ({ leg: withoutOperator, path })),
        from: 'Paris',
        to: 'London',
        look,
        format,
      }),
    ).toBe('2026-12-17-eurostar-9025-paris-london-night.mp4');
  });

  it('keeps safe characters only', () => {
    expect(
      videoFileName({ legs, from: 'Mâcon / Sacré-Cœur ', to: '../Saint-Étienne: “Châteaucreux”', look, format }),
    ).toBe('2026-12-17-eurostar-macon-sacre-coeur-saint-etienne-chateaucreux-night.mp4');
  });

  it('leaves out the operator when there are several legs', () => {
    expect(videoFileName({ legs: [...legs, ...legs], from: 'Paris', to: 'Dublin', look, format })).toBe(
      '2026-12-17-paris-dublin-night.mp4',
    );
  });

  it('leaves out a name without any safe character', () => {
    expect(videoFileName({ legs, from: 'Москва', to: 'Paris', look, format })).toBe(
      '2026-12-17-eurostar-paris-night.mp4',
    );
  });
});

it('goes from 0:00 on the first frame to the full length on the last', () => {
  expect(formatTime(0)).toBe('0:00');
  expect(formatTime(180)).toBe('0:03');
  expect(formatTime(479)).toBe('0:08');
  expect(formatTime(3900)).toBe('1:05');
});

it('requires a name of 60 characters at most', () => {
  expect(nameError('Paris')).toBeUndefined();
  expect(nameError('   ')).toBe('Enter a name.');
  expect(nameError('x'.repeat(60))).toBeUndefined();
  expect(nameError('x'.repeat(61))).toBe('Use 60 characters at most.');
});

it('says what happens before the first frame and after the last', () => {
  expect(progressText(0)).toBe('Loading the map…');
  expect(progressText(42)).toBe('42%');
  expect(progressText(100)).toBe('Finishing the file…');
});
