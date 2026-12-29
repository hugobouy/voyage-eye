import { describe, expect, it } from 'vitest';
import { DEFAULT_FORMAT } from '../core/format.ts';
import type { Leg } from '../core/journey.ts';
import type { VideoProject } from '../scene/project.ts';
import { changedName, exportChoiceText, exportFileName, formatTime, nameError, progressText } from './video-text.ts';

const leg: Leg = {
  mode: 'rail',
  operator: 'Eurostar',
  serviceName: 'Eurostar 9025',
  serviceDate: '2026-12-17',
  calls: [],
  provenance: { kind: 'manual', sourceId: 'manual' },
};

const choices = {
  look: 'night',
  length: 'normal',
  hiddenTexts: [],
  format: DEFAULT_FORMAT,
} as const satisfies Partial<VideoProject>;
const legs = [{ leg, path: { line: [], distance: 0, passes: [] } }];

describe('file name', () => {
  it('gives the date, the operator, both names and the look', () => {
    expect(exportFileName({ legs, from: 'Paris', to: 'London', ...choices }, 'mp4')).toBe(
      '2026-12-17-eurostar-paris-london-night.mp4',
    );
  });

  it('is the same for a still image, except its end', () => {
    expect(exportFileName({ legs, from: 'Paris', to: 'London', ...choices }, 'png')).toBe(
      '2026-12-17-eurostar-paris-london-night.png',
    );
  });

  it('uses the train when the operator is unknown', () => {
    const { operator, ...withoutOperator } = leg;
    expect(
      exportFileName(
        {
          legs: legs.map(({ path }) => ({ leg: withoutOperator, path })),
          from: 'Paris',
          to: 'London',
          ...choices,
        },
        'mp4',
      ),
    ).toBe('2026-12-17-eurostar-9025-paris-london-night.mp4');
  });

  it('keeps safe characters only', () => {
    expect(
      exportFileName({ legs, from: 'Mâcon / Sacré-Cœur ', to: '../Saint-Étienne: “Châteaucreux”', ...choices }, 'mp4'),
    ).toBe('2026-12-17-eurostar-macon-sacre-coeur-saint-etienne-chateaucreux-night.mp4');
  });

  it('leaves out the operator when there are several legs', () => {
    expect(exportFileName({ legs: [...legs, ...legs], from: 'Paris', to: 'Dublin', ...choices }, 'mp4')).toBe(
      '2026-12-17-paris-dublin-night.mp4',
    );
  });

  it('leaves out what is hidden in the video', () => {
    const project = { legs, from: 'Paris', to: 'London', ...choices };
    expect(exportFileName({ ...project, hiddenTexts: ['date'] }, 'mp4')).toBe('eurostar-paris-london-night.mp4');
    expect(exportFileName({ ...project, hiddenTexts: ['train'] }, 'mp4')).toBe('2026-12-17-paris-london-night.mp4');
  });

  it('leaves out a name without any safe character', () => {
    expect(exportFileName({ legs, from: 'Москва', to: 'Paris', ...choices }, 'mp4')).toBe(
      '2026-12-17-eurostar-paris-night.mp4',
    );
  });
});

it('goes from 0:00 on the first frame to the full length on the last', () => {
  expect(formatTime(0, 479)).toBe('0:00');
  expect(formatTime(180, 479)).toBe('0:03');
  expect(formatTime(479, 479)).toBe('0:08');
  expect(formatTime(3900, 9999)).toBe('1:05');
});

it('gives the half second that a short video of two legs ends with, as its length does', () => {
  expect(formatTime(448, 449)).toBe('0:07');
  expect(formatTime(449, 449)).toBe('0:07.5');
  expect(formatTime(629, 629)).toBe('0:10.5');
});

it('requires a name of 60 characters at most', () => {
  expect(nameError('Paris')).toBeUndefined();
  expect(nameError('   ')).toBe('Enter a name.');
  expect(nameError('x'.repeat(60))).toBeUndefined();
  expect(nameError('x'.repeat(61))).toBe('Use 60 characters at most.');
});

it('saves a name only when it is not that of the station, and passes over one that is too long', () => {
  const station = {
    id: 't:1',
    name: 'Paris Nord',
    position: [2.36, 48.88] as [number, number],
    timeZone: 'Europe/Paris',
  };
  const saved = { name: 'Paris', stationId: 't:1' };
  expect(changedName(' Paris ', station, undefined)).toEqual(saved);
  expect(changedName('x'.repeat(60), station, saved)?.name).toHaveLength(60);
  for (const text of ['', '  ', 'Paris Nord', ' Paris Nord '])
    expect(changedName(text, station, saved)).toBeUndefined();
  expect(changedName('x'.repeat(61), station, saved)).toBe(saved);
});

it('says what happens before the first frame and after the last', () => {
  expect(progressText(0)).toBe('Loading the map…');
  expect(progressText(42)).toBe('42%');
  expect(progressText(100)).toBe('Finishing the file…');
});

it('says what the file is like', () => {
  expect(exportChoiceText({ size: '2560x1440', fps: 30 })).toBe('2560 × 1440 at 30 frames per second');
});
