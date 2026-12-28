import { describe, expect, it } from 'vitest';
import { distance } from '../core/distance.ts';
import type { LngLat } from '../core/journey.ts';
import type { Path } from '../core/path.ts';
import { VIDEO_LENGTHS } from '../core/video.ts';
import { ACTION_AREA, finalView, viewAt } from './camera.ts';
import { scaleAt, toScreen, toWorld, type View } from './mercator.ts';
import { createTrip, momentAt } from './trip.ts';

const routes: Record<string, LngLat[]> = {
  '20 km': [
    [2.32, 48.84],
    [2.25, 48.82],
    [2.13, 48.8],
  ],
  '1,000 km': [
    [2.36, 48.88],
    [3, 47],
    [4.8, 45.7],
    [5.4, 43.3],
    [7.3, 43.7],
  ],
  'due north to south': [
    [2, 50],
    [2, 45],
  ],
  'due east to west': [
    [7, 48],
    [1, 48],
  ],
  'with a reversal': [
    [2, 48],
    [4, 48],
    [4, 49],
    [4, 48],
    [2.5, 47],
  ],
  'a single point': [[2, 48]],
};

/** Largest change from one item to the next. */
const largestStep = (values: number[]) =>
  Math.max(...values.slice(1).map((value, index) => Math.abs(value - (values[index] as number))));
const steps = (values: number[]) => values.slice(1).map((value, index) => value - (values[index] as number));

const everyLength = <T>(cases: Record<string, T>) =>
  Object.entries(cases).flatMap(([name, item]) => VIDEO_LENGTHS.map((length) => [name, length, item] as const));

describe.each(everyLength(routes))('camera on a route of %s, %s', (_, length, line) => {
  const route = createTrip([{ line, distance: line.length > 1 ? 100_000 : 0, passes: [] }], length);
  const frames = Array.from({ length: route.seconds * 60 }, (_, frame) => frame);
  const points = line.map(toWorld);
  const last = finalView(route);
  const views = frames.map((frame) => viewAt(route, frame));

  it('ends still on the whole route, inside the action area', () => {
    for (const view of views.slice(-85)) {
      expect(view.zoom).toBeCloseTo(last.zoom, 9);
      expect(view.centre.x).toBeCloseTo(last.centre.x, 9);
      expect(view.centre.y).toBeCloseTo(last.centre.y, 9);
    }
    for (const point of points) {
      const { x, y } = toScreen(last, point);
      expect(x).toBeGreaterThan(ACTION_AREA.left - 0.01);
      expect(x).toBeLessThan(ACTION_AREA.right + 0.01);
      expect(y).toBeGreaterThan(ACTION_AREA.top - 0.01);
      expect(y).toBeLessThan(ACTION_AREA.bottom + 0.01);
    }
  });

  it('starts close to the departure and only pulls back', () => {
    const start = toScreen(views[0] as View, points[0] as { x: number; y: number });
    expect(start.x).toBeCloseTo((ACTION_AREA.left + ACTION_AREA.right) / 2, 0);
    expect(start.y).toBeCloseTo((ACTION_AREA.top + ACTION_AREA.bottom) / 2, 0);
    expect((views[0] as View).zoom).toBeGreaterThan(last.zoom + 0.9);
    expect(Math.max(...steps(views.map(({ zoom }) => zoom)))).toBeLessThanOrEqual(0);
  });

  it('keeps the train on screen, beside the texts', () => {
    views.forEach((view, frame) => {
      const { x, y } = toScreen(view, momentAt(route, frame).position);
      expect(x).toBeGreaterThan(ACTION_AREA.left - 60);
      expect(x).toBeLessThan(ACTION_AREA.right + 60);
      expect(y).toBeGreaterThan(20);
      expect(y).toBeLessThan(1060);
    });
  });

  it('moves without a jump', () => {
    // Movement of the map in the middle of the screen from frame to frame, in pixels.
    const move = (axis: 'x' | 'y') =>
      steps(views.map(({ centre }) => centre[axis])).map((step, index) => step * scaleAt((views[index] as View).zoom));
    for (const axis of ['x', 'y'] as const) {
      expect(Math.max(...move(axis).map(Math.abs))).toBeLessThan(25);
      expect(largestStep(move(axis))).toBeLessThan(1.2);
    }
    const zoomSteps = steps(views.map(({ zoom }) => zoom));
    // A short video pulls back in less time, though from less close: a little faster is accepted there only.
    expect(Math.max(...zoomSteps.map(Math.abs))).toBeLessThan(length === 'short' ? 0.025 : 0.02);
    expect(largestStep(zoomSteps)).toBeLessThan(0.0005);
  });
});

describe('camera on a journey of several legs', () => {
  const pathOf = (...line: LngLat[]): Path => ({ line, distance: lengthInMetres(line), passes: [] });
  const zigzag = Array.from({ length: 21 }, (_, i): LngLat => [i % 2 ? 7 : 0, 50 - i / 3]);
  const journeys: Record<string, Path[]> = {
    'a short leg between two long ones': [
      pathOf([2.3, 48.8], [5, 47.3]),
      pathOf([5, 47.3], [4.8, 47]),
      pathOf([4.8, 47], [4.8, 43.7]),
    ],
    'there and back': [pathOf([2, 48], [7, 48]), pathOf([7, 48], [2, 48])],
    'a crossing of 1,000 km': [pathOf([2, 48], [2.2, 48]), pathOf([12, 42], [12.2, 42])],
    'two crossings of the whole map': [
      pathOf([2.3, 48.8], [2.33, 48.83]),
      pathOf([12.5, 41.9], [12.6, 41.95]),
      pathOf([2.3, 48.8], [2.33, 48.83]),
    ],
    '20 legs across the whole map': zigzag.slice(1).map((end, i) => pathOf(zigzag[i] as LngLat, end)),
  };

  it.each(everyLength(journeys))('follows %s without a jump, %s', (_, length, paths) => {
    const trip = createTrip(paths, length);
    const last = finalView(trip);
    const views = Array.from({ length: trip.seconds * 60 }, (_, frame) => viewAt(trip, frame));
    views.forEach((view, frame) => {
      const { x, y } = toScreen(view, momentAt(trip, frame).position);
      expect(x).toBeGreaterThan(ACTION_AREA.left - 60);
      expect(x).toBeLessThan(ACTION_AREA.right + 60);
      expect(y).toBeGreaterThan(20);
      expect(y).toBeLessThan(1060);
    });
    expect(Math.max(...steps(views.map(({ zoom }) => zoom)))).toBeLessThanOrEqual(0);
    for (const axis of ['x', 'y'] as const) {
      const move = steps(views.map(({ centre }) => centre[axis])).map((s, i) => s * scaleAt((views[i] as View).zoom));
      expect(Math.max(...move.map(Math.abs))).toBeLessThan(45);
      expect(largestStep(move)).toBeLessThan(2.5);
    }
    // Still for the last second and a half.
    expect(views.at(-90)?.zoom).toBeCloseTo(last.zoom, 9);
    expect(views.at(-90)?.centre.x).toBeCloseTo(last.centre.x, 9);
  });

  it('starts as close as usual when the change is short', () => {
    const trip = createTrip([pathOf([3.07, 50.63], [2.355, 48.88]), pathOf([2.373, 48.844], [4.86, 45.76])]);
    expect(viewAt(trip, 0).zoom - finalView(trip).zoom).toBeCloseTo(2.6, 9);
  });
});

const lengthInMetres = (line: LngLat[]) =>
  line.slice(1).reduce((sum, point, i) => sum + distance(line[i] as LngLat, point), 0);
