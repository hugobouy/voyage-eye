import { ease } from './easing.ts';
import { FPS } from './project.ts';

/** Seconds. */
const JOURNEY = { start: 0.7, end: 6.3 };
const TITLE = { start: 0, end: 0.6 };
const DETAILS = { start: 0.2, end: 0.8 };
const DISTANCE = { start: 0.5, end: 1.1 };
const STOP_FADE = 0.4;

/** How far the train is. */
export const metresAt = (distance: number, frame: number): number =>
  distance * ease(frame / FPS, JOURNEY.start, JOURNEY.end);

/** The credit is not here: it is always visible. */
export function textOpacities(frame: number) {
  const seconds = frame / FPS;
  return {
    title: ease(seconds, TITLE.start, TITLE.end),
    details: ease(seconds, DETAILS.start, DETAILS.end),
    distance: ease(seconds, DISTANCE.start, DISTANCE.end),
  };
}

/** A stop appears when the train gets there. */
export function stopOpacity(stopMetres: number, distance: number, frame: number): number {
  let arrival = 0;
  while (arrival < JOURNEY.end * FPS && metresAt(distance, arrival) < stopMetres) arrival++;
  return ease((frame - arrival) / FPS, 0, STOP_FADE);
}
