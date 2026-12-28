import { describe, expect, it } from 'vitest';
import { frameCountOf } from './project.ts';
import { metresAt, type Span, shareTime, shownLeg } from './timeline.ts';

const lengths = (spans: Span[]) => spans.map(({ start, end }) => end - start);
const pauses = (spans: Span[]) => spans.slice(1).map(({ start }, i) => start - (spans[i] as Span).end);
const KM = 1000;

it.each([
  [1, 'normal', 480],
  [2, 'normal', 600],
  [5, 'normal', 960],
  [20, 'normal', 960],
  [1, 'short', 360],
  [2, 'short', 450],
  [20, 'short', 720],
  [1, 'long', 720],
  [2, 'long', 900],
  [20, 'long', 1440],
] as const)('makes a clip of %i legs, %s, last %i frames', (count, length, frames) => {
  expect(frameCountOf({ legs: Array(count).fill(undefined), length })).toBe(frames);
});

describe('shareTime', () => {
  it('gives one leg the whole movement', () => {
    expect(shareTime([430 * KM], [], 8)).toEqual([{ start: 0.7, end: 6.3 }]);
  });

  it.each([6, 8, 12])('gives a clip of %i seconds the same time to read, before and after the ride', (seconds) => {
    const [ride] = shareTime([430 * KM], [], seconds) as [Span];
    expect(ride.start).toBeCloseTo(0.7, 9);
    expect(seconds - ride.end).toBeCloseTo(1.7, 9);
  });

  it('shares by distance, and still shows a short leg', () => {
    const spans = shareTime([400 * KM, 20 * KM, 800 * KM], [0, 0], 12);
    const [first, short, last] = lengths(spans) as [number, number, number];
    expect(short).toBeGreaterThanOrEqual(1.2);
    expect(short).toBeLessThan(1.4);
    expect(last - 1.2).toBeCloseTo(2 * (first - 1.2), 9);
    expect(spans.at(-1)?.end).toBe(12 - 1.7);
  });

  it('gives 20 legs a fair part when the minimum does not fit', () => {
    const spans = shareTime([5000 * KM, ...Array(19).fill(KM)], Array(19).fill(5 * KM), 16);
    expect(Math.min(...lengths(spans))).toBeGreaterThan(0.35);
    expect(Math.min(...pauses(spans))).toBeGreaterThan(0.1);
    expect(spans.at(-1)?.end).toBeCloseTo(14.3, 9);
  });

  it('crosses to the next leg in a short time, whatever the distance', () => {
    const [near, far] = pauses(shareTime([100 * KM, 100 * KM, 100 * KM], [0, 900 * KM], 12));
    expect(near).toBeCloseTo(0.2, 9);
    expect(far).toBeCloseTo(1, 9);
  });

  it('accepts legs without any length', () => {
    for (const span of shareTime([0, 0], [0], 10)) expect(span.end - span.start).toBeCloseTo(3.7, 9);
    expect(pauses(shareTime([0, 0], [300 * KM], 10))[0]).toBeCloseTo(1, 9);
  });
});

it('starts and ends each leg at rest', () => {
  const span = { start: 1, end: 3 };
  expect([60, 63, 120, 177, 180].map((frame) => Math.round(metresAt(1000, span, frame)))).toEqual([
    0, 0, 500, 1000, 1000,
  ]);
});

describe('shownLeg', () => {
  const spans = [
    { start: 1, end: 3 },
    { start: 3.5, end: 5 },
  ];

  it('changes as the next leg starts, not during the crossing', () => {
    expect(shownLeg(spans, 0)).toEqual({ leg: 0, next: 0 });
    expect(shownLeg(spans, 3.25 * 60)).toEqual({ leg: 0, next: 0 });
    expect(shownLeg(spans, 3.5 * 60)).toEqual({ leg: 0, next: expect.closeTo(0.5) });
    expect(shownLeg(spans, 3.75 * 60)).toEqual({ leg: 1, next: 0 });
    expect(shownLeg(spans, 599)).toEqual({ leg: 1, next: 0 });
  });

  it.each([12, 16])('shows each of 20 short legs fully in %i seconds', (seconds) => {
    const many = shareTime(Array(20).fill(1), Array(19).fill(0), seconds);
    const full = new Set<number>();
    for (let frame = 0; frame < seconds * 60; frame++) {
      const { leg, next } = shownLeg(many, frame);
      if (next === 0) full.add(leg);
    }
    expect(full.size).toBe(20);
  });
});
