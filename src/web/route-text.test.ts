import { describe, expect, it } from 'vitest';
import type { LegSketch, SavedJourney } from '../core/api.ts';
import { DEFAULT_FORMAT, type TextFormat } from '../core/format.ts';
import type { Call } from '../core/journey.ts';
import type { PathFailure } from '../core/path.ts';
import {
  describeDistance,
  describeMissingRoute,
  describeTotalDistance,
  describeViaPoint,
  failureMessage,
  failureTitle,
} from './route-text.ts';

const calls: Call[] = ['Paris', 'Dijon', 'Madrid'].map((name) => ({
  station: { id: name, name, position: [2, 48], timeZone: 'Europe/Paris' },
}));

const notFound = (failure: PathFailure) =>
  failureMessage({ step: 'find', code: 'path-not-found', failure }, calls, DEFAULT_FORMAT);

it('does not present the length of an indicative line as exact', () => {
  const path = { line: [], distance: 105_200, passes: [] };
  expect(describeDistance(path, DEFAULT_FORMAT)).toBe('105 km by rail');
  expect(describeDistance({ ...path, isIndicative: true }, DEFAULT_FORMAT)).toBe('About 105 km');
});

it('gives the distance of a journey only when it is known for each leg', () => {
  const journey = (...sketches: (Partial<LegSketch> | undefined)[]): SavedJourney => ({
    id: 'a',
    legs: sketches.map((sketch, i) => ({
      id: String(i),
      mode: 'rail',
      serviceName: 'TER 1',
      serviceDate: '2026-05-01',
      calls,
      provenance: { kind: 'manual', sourceId: 'manual' },
      via: [],
      ...(sketch && { sketch: { madeFor: '', line: [], distance: 100_400, ...sketch } }),
    })),
  });
  expect(describeTotalDistance(journey({}), DEFAULT_FORMAT)).toBe('100 km by rail');
  expect(describeTotalDistance(journey({}, {}), DEFAULT_FORMAT)).toBe('201 km by rail');
  expect(describeTotalDistance(journey({}, { isIndicative: true }), DEFAULT_FORMAT)).toBe('About 201 km');
  expect(describeTotalDistance(journey(undefined), DEFAULT_FORMAT)).toBe('No distance yet: its route is not found');
  expect(describeTotalDistance(journey({}, undefined), DEFAULT_FORMAT)).toBe('No distance yet: its route is not found');
});

it('says between which stops a via point is', () => {
  expect(describeViaPoint(calls, { position: [3, 47], afterCall: 1 }, 0)).toBe('Via point 1, between Dijon and Madrid');
});

describe('no route', () => {
  it('names the point without a railway', () => {
    expect(notFound({ reason: 'no-track', point: { kind: 'via', index: 1 } })).toBe(
      'No railway within 500 m of via point 2. Move it or remove it.',
    );
    expect(notFound({ reason: 'no-track', point: { kind: 'call', index: 2 } })).toBe(
      'No railway within 500 m of Madrid. The rail data covers France, Great Britain, Italy, Spain, Belgium, the Netherlands and western Germany only.',
    );
  });

  it('gives the limit in miles to those who chose them', () => {
    const failure: PathFailure = { reason: 'no-track', point: { kind: 'via', index: 0 } };
    const american: TextFormat = { date: 'month-first', distance: 'mi' };
    expect(failureMessage({ step: 'find', code: 'path-not-found', failure }, calls, american)).toContain(
      'No railway within 0.3 miles of via point 1.',
    );
  });

  it('names both ends of a missing connection, and what can be changed', () => {
    const dijon = { kind: 'call', index: 1 } as const;
    const via = { kind: 'via', index: 0 } as const;
    expect(notFound({ reason: 'no-connection', from: dijon, to: via })).toBe(
      'No railway found from Dijon to via point 1. Move or remove via point 1.',
    );
    expect(notFound({ reason: 'no-connection', from: dijon, to: { kind: 'call', index: 2 } })).toBe(
      'No railway found from Dijon to Madrid. The rail data covers France, Great Britain, Italy, Spain, Belgium, the Netherlands and western Germany only.',
    );
  });
});

it('says how to get the rail network', () => {
  const failure = { step: 'find', code: 'rail-network-unavailable' } as const;
  expect(failureTitle(failure)).toBe('Rail network not available');
  expect(failureMessage(failure, calls, DEFAULT_FORMAT)).toContain('scripts/rail-network.sh');
});

it('never lets unsaved via points pass for saved', () => {
  const failure = { step: 'save', code: 'unreachable' } as const;
  expect(failureTitle(failure)).toBe('Via points not saved');
  expect(failureMessage(failure, calls, DEFAULT_FORMAT)).toBe(
    'Cannot reach the local server. Check that Voyage Eye is still running. Your last changes are only on this page.',
  );
});

it('warns before saving that a train has no route, and names the stops', () => {
  const at = (...ids: string[]) => describeMissingRoute(calls, new Set(ids));
  expect(at()).toBeUndefined();
  expect(at('Madrid')).toBe('Route not available: no rail data near Madrid.');
  expect(at('Dijon', 'Madrid')).toBe('Route not available: no rail data near Dijon and Madrid.');
});

it('does not list all the stops of a long train', () => {
  const long = ['A', 'B', 'C', 'D', 'E'].map(
    (name): Call => ({
      station: { id: name, name, position: [8, 47], timeZone: 'Europe/Zurich' },
    }),
  );
  expect(describeMissingRoute(long, new Set(['A', 'B', 'C', 'D', 'E']))).toBe(
    'Route not available: no rail data near A, B, C and 2 other stops.',
  );
});
