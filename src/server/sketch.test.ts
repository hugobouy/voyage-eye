import { expect, test } from 'vitest';
import type { SavedLeg } from '../core/api.ts';
import type { LngLat } from '../core/journey.ts';
import { simplify, sketchOf } from './sketch.ts';

test('keeps the ends and the corners of a line, and leaves out what is straight', () => {
  const corner: LngLat[] = [
    [0, 0],
    [1, 0],
    [2, 0],
    [2, 1],
    [2, 2],
  ];
  expect(simplify(corner, 60)).toEqual([
    [0, 0],
    [2, 0],
    [2, 2],
  ]);
  expect(simplify(corner, 2)).toEqual([
    [0, 0],
    [2, 2],
  ]);
  expect(simplify([[1, 1]], 60)).toEqual([[1, 1]]);
});

test('keeps the end of a line where a train turns back, also when it returns to its start', () => {
  const there: LngLat[] = [
    [0, 0],
    [1, 0],
    [3, 0],
    [2, 0],
  ];
  expect(simplify(there, 60)).toEqual([
    [0, 0],
    [3, 0],
    [2, 0],
  ]);
  expect(simplify([...there, [0, 0]], 60)).toEqual([
    [0, 0],
    [3, 0],
    [0, 0],
  ]);
});

test('a sketch of a long line has 60 points, in order and near the line, with 5 decimals', () => {
  // Three waves, 6 degrees long and 1 high on each side.
  const wave = (x: number) => 45 + Math.sin(x * Math.PI);
  const line = Array.from({ length: 20_001 }, (_, i): LngLat => [i * 0.0003, wave(i * 0.0003)]);
  const leg: SavedLeg = {
    id: 'a',
    mode: 'rail',
    serviceName: 'TER 1',
    serviceDate: '2026-05-01',
    calls: [],
    provenance: { kind: 'manual', sourceId: 'manual' },
    via: [],
  };
  const sketch = sketchOf(leg, { line, distance: 1234.5, passes: [0, 20_000] });
  expect(sketch).toMatchObject({ distance: 1234.5, madeFor: expect.any(String) });
  expect(sketch).not.toHaveProperty('isIndicative');
  expect(sketch.line).toHaveLength(60);
  expect(sketch.line.at(0)).toEqual([0, 45]);
  expect(sketch.line.at(-1)).toEqual([6, 45]);
  for (const [i, [x, y]] of sketch.line.entries()) {
    const [nextX, nextY] = sketch.line[i + 1] ?? [x, y];
    if (i < 59) expect(nextX).toBeGreaterThan(x);
    expect(Math.abs((y + nextY) / 2 - wave((x + nextX) / 2))).toBeLessThan(0.02);
    expect(String(x).length).toBeLessThanOrEqual('0.12345'.length);
  }
});
