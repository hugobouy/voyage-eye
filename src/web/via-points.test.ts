import { describe, expect, it } from 'vitest';
import type { Call, LngLat } from '../core/journey.ts';
import type { Path, ViaPoint } from '../core/path.ts';
import { addViaPoint, moveViaPoint, type Route, removeViaPoint } from './via-points.ts';

const callsAt = (...positions: LngLat[]): Call[] =>
  positions.map((position, index) => ({
    station: { id: String(index), name: `Stop ${index}`, position, timeZone: 'Europe/Paris' },
  }));

const viaAt = (afterCall: number, ...position: LngLat): ViaPoint => ({ afterCall, position });

// Three stops from west to east, on a line that goes far north between the first two.
const calls = callsAt([0, 45], [4, 45], [8, 45]);
const path: Path = {
  line: [
    [0, 45],
    [0, 48],
    [4, 48],
    [4, 45],
    [6, 45],
    [8, 45],
  ],
  distance: 1000,
  passes: [0, 3, 5],
};

describe('place of a new via point', () => {
  it('follows the line', () => {
    const { via } = addViaPoint(calls, { via: [], path }, [3.9, 47]);
    expect(via).toEqual([viaAt(0, 3.9, 47)]);
    expect(addViaPoint(calls, { via: [], path }, [6, 45.1]).via).toEqual([viaAt(1, 6, 45.1)]);
  });

  it('goes before or after the via points already between the same stops', () => {
    const route: Route = { via: [viaAt(0, 2, 48)], path: { ...path, passes: [0, 2, 3, 5] } };
    expect(addViaPoint(calls, route, [0.1, 46]).via).toEqual([viaAt(0, 0.1, 46), viaAt(0, 2, 48)]);
    expect(addViaPoint(calls, route, [4.1, 47]).via).toEqual([viaAt(0, 2, 48), viaAt(0, 4.1, 47)]);
    expect(addViaPoint(calls, route, [7, 45]).via).toEqual([viaAt(0, 2, 48), viaAt(1, 7, 45)]);
  });

  it('uses straight lines between the points when there is no path', () => {
    const route: Route = { via: [viaAt(0, 2, 48)], path: null };
    expect(addViaPoint(calls, route, [1, 46.6]).via).toEqual([viaAt(0, 1, 46.6), viaAt(0, 2, 48)]);
    expect(addViaPoint(calls, route, [3, 46.6]).via).toEqual([viaAt(0, 2, 48), viaAt(0, 3, 46.6)]);
    expect(addViaPoint(calls, route, [7, 44]).via).toEqual([viaAt(0, 2, 48), viaAt(1, 7, 44)]);
  });

  it('is never before the first stop or after the last one', () => {
    expect(addViaPoint(calls, { via: [], path }, [-5, 44]).via[0]?.afterCall).toBe(0);
    expect(addViaPoint(calls, { via: [], path }, [12, 45]).via[0]?.afterCall).toBe(1);
    const samePlace: Path = { line: [[0, 45]], distance: 0, passes: [0, 0] };
    expect(addViaPoint(calls.slice(0, 2), { via: [], path: samePlace }, [1, 45]).via[0]?.afterCall).toBe(0);
  });

  it('counts a degree of longitude as shorter than one of latitude', () => {
    // At 60° north: 1.5° east is 83 km away, 1° north is 111 km away.
    const northern = callsAt([0, 61], [-5, 61], [1.5, 55], [1.5, 65]);
    expect(addViaPoint(northern, { via: [], path: null }, [0, 60]).via[0]?.afterCall).toBe(2);
  });
});

it('keeps the order of points added before the new line is known', () => {
  let route: Route = { via: [], path };
  for (const position of [
    [7, 45],
    [4, 46],
    [0, 46],
  ] as LngLat[]) {
    route = addViaPoint(calls, route, position);
  }
  expect(route.via).toEqual([viaAt(0, 0, 46), viaAt(0, 4, 46), viaAt(1, 7, 45)]);
  expect(route.path?.passes).toEqual([0, 0, 2, 3, 4, 5]);

  route = removeViaPoint(route, 1);
  expect(route.via).toEqual([viaAt(0, 0, 46), viaAt(1, 7, 45)]);
  expect(route.path?.passes).toEqual([0, 0, 3, 4, 5]);
});

it('keeps the place of a via point that is moved', () => {
  const route: Route = { via: [viaAt(0, 2, 48), viaAt(1, 6, 45)], path: null };
  expect(moveViaPoint(route, 0, [7, 45]).via).toEqual([viaAt(0, 7, 45), viaAt(1, 6, 45)]);
});
