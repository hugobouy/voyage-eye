import type { LngLat } from '../core/journey.ts';

// Web Mercator, computed here rather than by the map, so that the camera can be tested without one.

/** All positions and lengths of the scene are in these pixels, whatever the size of the canvas. */
export const SCENE_WIDTH = 1920;
export const SCENE_HEIGHT = 1080;

/** MapLibre draws the whole world this wide at zoom 0. */
const WORLD_SIZE = 512;

/** A position on the screen in pixels, or in the world from 0 to 1, both from the top left. */
export interface Point {
  x: number;
  y: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface View {
  /** World position at the centre of the screen. */
  centre: Point;
  zoom: number;
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function toWorld([lng, lat]: LngLat): Point {
  return { x: (lng + 180) / 360, y: 0.5 - Math.asinh(Math.tan(radians(lat))) / (2 * Math.PI) };
}

export function toLngLat({ x, y }: Point): LngLat {
  return [x * 360 - 180, (Math.atan(Math.sinh((0.5 - y) * 2 * Math.PI)) * 180) / Math.PI];
}

/** Pixels per world width. */
export const scaleAt = (zoom: number): number => WORLD_SIZE * 2 ** zoom;

export function toScreen({ centre, zoom }: View, { x, y }: Point): Point {
  const scale = scaleAt(zoom);
  return { x: SCENE_WIDTH / 2 + (x - centre.x) * scale, y: SCENE_HEIGHT / 2 + (y - centre.y) * scale };
}

/** The view that shows a world position at a given place on the screen. */
export function viewWith(world: Point, screen: Point, zoom: number): View {
  const scale = scaleAt(zoom);
  return {
    centre: {
      x: world.x - (screen.x - SCENE_WIDTH / 2) / scale,
      y: world.y - (screen.y - SCENE_HEIGHT / 2) / scale,
    },
    zoom,
  };
}

export function boundsOf(points: Point[]): Box {
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const { x, y } of points) {
    box.left = Math.min(box.left, x);
    box.top = Math.min(box.top, y);
    box.right = Math.max(box.right, x);
    box.bottom = Math.max(box.bottom, y);
  }
  return box;
}

export const centreOf = ({ left, top, right, bottom }: Box): Point => ({
  x: (left + right) / 2,
  y: (top + bottom) / 2,
});

/** The closest zoom, up to `maxZoom`, at which a world area fits in an area of the screen. */
export function zoomToFit(world: Box, screen: Box, maxZoom: number): number {
  const scale = Math.min(
    (screen.right - screen.left) / (world.right - world.left),
    (screen.bottom - screen.top) / (world.bottom - world.top),
  );
  return Math.min(Math.log2(scale / WORLD_SIZE), maxZoom);
}
