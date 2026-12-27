import { describe, expect, it } from 'vitest';
import type { Journey } from '../core/journey.ts';
import { formatTime, nameError, progressText, videoFileName } from './video-text.ts';

const journey: Journey = {
  mode: 'rail',
  operator: 'Eurostar',
  serviceName: 'Eurostar 9025',
  serviceDate: '2026-12-17',
  calls: [],
  provenance: { kind: 'manual', sourceId: 'manual' },
};

describe('file name', () => {
  it('gives the date, the operator and both names', () => {
    expect(videoFileName(journey, 'Paris', 'London')).toBe('2026-12-17-eurostar-paris-london.mp4');
  });

  it('uses the train when the operator is unknown', () => {
    const { operator, ...withoutOperator } = journey;
    expect(videoFileName(withoutOperator, 'Paris', 'London')).toBe('2026-12-17-eurostar-9025-paris-london.mp4');
  });

  it('keeps safe characters only', () => {
    expect(videoFileName(journey, 'Mâcon / Sacré-Cœur ', '../Saint-Étienne: “Châteaucreux”')).toBe(
      '2026-12-17-eurostar-macon-sacre-coeur-saint-etienne-chateaucreux.mp4',
    );
  });

  it('leaves out a name without any safe character', () => {
    expect(videoFileName(journey, 'Москва', 'Paris')).toBe('2026-12-17-eurostar-paris.mp4');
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
