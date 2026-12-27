import { describe, expect, it } from 'vitest';
import { distance } from '../../core/distance.ts';
import type { Call, LngLat } from '../../core/journey.ts';
import { indicativePathFinder } from './path-finder.ts';

const callsAt = (...positions: LngLat[]): Call[] =>
  positions.map((position, i) => ({ station: { id: `${i}`, name: `${i}`, position, timeZone: 'Europe/Dublin' } }));
const find = indicativePathFinder.find;

const holyhead: LngLat = [-4.62, 53.31];
const dublin: LngLat = [-6.21, 53.35];

describe('indicative line', () => {
  it('is straight between two points, and says that it is not the real route', async () => {
    const { line, distance: metres, passes, isIndicative } = await find(callsAt(holyhead, dublin));
    expect(isIndicative).toBe(true);
    expect([line[passes[0] as number], line[passes[1] as number]]).toEqual([holyhead, dublin]);
    expect(metres / 1000).toBeCloseTo(105.7, 0);
    for (const [lng, lat] of line) expect(lat).toBeCloseTo(53.31 + ((lng + 4.62) / -1.59) * 0.04, 3);
  });

  it('passes exactly through calls and via points, in travel order', async () => {
    const calls = callsAt([0, 50], [2, 50], [4, 50]);
    const via = [
      { position: [3, 51] as LngLat, afterCall: 1 },
      { position: [1, 49] as LngLat, afterCall: 0 },
      { position: [3.5, 51] as LngLat, afterCall: 1 },
    ];
    const { line, passes } = await find(calls, { via });
    expect(passes.map((index) => line[index])).toEqual([
      [0, 50],
      [1, 49],
      [2, 50],
      [3, 51],
      [3.5, 51],
      [4, 50],
    ]);
    expect(passes).toEqual(passes.toSorted((a, b) => a - b));
    expect(passes.at(-1)).toBe(line.length - 1);
  });

  it('has no loop, no sharp corner and no wide detour, even with points close together', async () => {
    const points: LngLat[] = [
      [0, 50],
      [3, 50],
      [3.05, 50.05],
      [3, 53],
      [0, 53],
    ];
    const { line } = await find(callsAt(...points));
    for (const [lng, lat] of line) {
      expect(lng).toBeGreaterThan(-0.3);
      expect(lng).toBeLessThan(3.5);
      expect(lat).toBeGreaterThan(49.7);
      expect(lat).toBeLessThan(53.3);
    }
    // Added up, the turns of a loop would be a full circle more than the half turn of this route.
    const headings = line.slice(1).map(([lng, lat], i) => {
      const [fromLng, fromLat] = line[i] as LngLat;
      return Math.atan2(lat - fromLat, (lng - fromLng) * Math.cos((lat * Math.PI) / 180));
    });
    const turns = headings.slice(1).map((to, i) => {
      const turn = to - (headings[i] as number);
      return Math.atan2(Math.sin(turn), Math.cos(turn));
    });
    expect(Math.abs(turns.reduce((sum, turn) => sum + turn, 0))).toBeLessThan(1.3 * Math.PI);
    expect(Math.max(...turns.map(Math.abs))).toBeLessThan(0.5);
  });

  it('accepts several points in the same place', async () => {
    const calls = callsAt(holyhead, dublin, dublin);
    const { line, passes, distance: metres } = await find(calls, { via: [{ position: holyhead, afterCall: 0 }] });
    expect(passes).toEqual([0, 0, 64, 64]);
    expect(metres).toBeCloseTo(distance(holyhead, dublin), -2);
    expect(line.flat().every(Number.isFinite)).toBe(true);
    expect(await find(callsAt(dublin, dublin))).toEqual({
      line: [dublin],
      distance: 0,
      passes: [0, 0],
      isIndicative: true,
    });
  });

  it('refuses a via point that is not between two calls', async () => {
    await expect(find(callsAt(holyhead, dublin), { via: [{ position: dublin, afterCall: 1 }] })).rejects.toThrow(
      RangeError,
    );
    await expect(find(callsAt(holyhead))).rejects.toThrow(RangeError);
  });
});
