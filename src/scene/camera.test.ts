import { describe, expect, it } from 'vitest';
import type { LngLat } from '../core/journey.ts';
import { ACTION_AREA, finalView, viewAt } from './camera.ts';
import { scaleAt, toScreen, type View } from './mercator.ts';
import { FRAME_COUNT } from './project.ts';
import { createRoute, positionAt } from './route.ts';
import { metresAt } from './timeline.ts';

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
const frames = Array.from({ length: FRAME_COUNT }, (_, frame) => frame);

/** Largest change from one item to the next. */
const largestStep = (values: number[]) =>
  Math.max(...values.slice(1).map((value, index) => Math.abs(value - (values[index] as number))));
const steps = (values: number[]) => values.slice(1).map((value, index) => value - (values[index] as number));

describe.each(Object.entries(routes))('camera on a route of %s', (_, line) => {
  const route = createRoute({ line, distance: line.length > 1 ? 100_000 : 0, passes: [] });
  const last = finalView(route);
  const views = frames.map((frame) => viewAt(route, frame));

  it('ends still on the whole route, inside the action area', () => {
    for (const view of views.slice(395)) {
      expect(view.zoom).toBeCloseTo(last.zoom, 9);
      expect(view.centre.x).toBeCloseTo(last.centre.x, 9);
      expect(view.centre.y).toBeCloseTo(last.centre.y, 9);
    }
    for (const point of route.points) {
      const { x, y } = toScreen(last, point);
      expect(x).toBeGreaterThan(ACTION_AREA.left - 0.01);
      expect(x).toBeLessThan(ACTION_AREA.right + 0.01);
      expect(y).toBeGreaterThan(ACTION_AREA.top - 0.01);
      expect(y).toBeLessThan(ACTION_AREA.bottom + 0.01);
    }
  });

  it('starts close to the departure and only pulls back', () => {
    const start = toScreen(views[0] as View, route.points[0] as { x: number; y: number });
    expect(start.x).toBeCloseTo((ACTION_AREA.left + ACTION_AREA.right) / 2, 0);
    expect(start.y).toBeCloseTo((ACTION_AREA.top + ACTION_AREA.bottom) / 2, 0);
    expect((views[0] as View).zoom).toBeGreaterThan(last.zoom + 0.9);
    expect(Math.max(...steps(views.map(({ zoom }) => zoom)))).toBeLessThanOrEqual(0);
  });

  it('keeps the train on screen, beside the texts', () => {
    views.forEach((view, frame) => {
      const { x, y } = toScreen(view, positionAt(route, metresAt(route.distance, frame)));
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
    expect(Math.max(...zoomSteps.map(Math.abs))).toBeLessThan(0.02);
    expect(largestStep(zoomSteps)).toBeLessThan(0.0005);
  });
});
