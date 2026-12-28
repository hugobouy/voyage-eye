import { ease } from './easing.ts';
import { FPS } from './project.ts';

// When the user chooses another length, the ride takes more or less time. The times below are what the eye needs to read a
// text or to follow a change, so they stay the same. Only with many legs, when they do not all fit, the shortest leg and
// the crossings get a share of the movement instead: they are then shorter in a short video.

/** Seconds from the start of the video, and before its end. */
const MOVEMENT = { start: 0.7, beforeEnd: 1.7 };
/** Seconds. */
const TITLE = { start: 0, end: 0.6 };
const DETAILS = { start: 0.2, end: 0.8 };
const DISTANCE = { start: 0.5, end: 1.1 };
const STOP_FADE = 0.4;

/** Seconds a leg gets at least, so that a short bus ride between two long trains is seen. */
const SHORTEST_LEG = 1.2;
/** With many legs that is too much: then each gets at least this share of what it would have if all were equal. */
const SHORTEST_SHARE = 0.7;
/**
 * Seconds to cross from the end of a leg to the start of the next: from the same station, and when the crossing is
 * at least as long as all legs together.
 */
const CROSSING = { shortest: 0.2, longest: 1 };
/** All crossings together take at most this share of the movement. */
const MAX_CROSSINGS = 0.25;
/** The icon and the texts of a leg replace those of the one before within these seconds, before and after it starts. */
const HANDOVER = 0.2;

export interface Span {
  /** Seconds. */
  start: number;
  end: number;
}

/**
 * When each leg is travelled. Between two of them the traveller crosses to the next start.
 * @param distances metres of each leg
 * @param crossings metres between each leg and the next
 */
export function shareTime(distances: number[], crossings: number[], seconds: number): Span[] {
  const total = sum(distances);
  const movement = seconds - MOVEMENT.beforeEnd - MOVEMENT.start;
  const wanted = crossings.map(
    (metres) => CROSSING.shortest + (CROSSING.longest - CROSSING.shortest) * (metres ? Math.min(metres / total, 1) : 0),
  );
  const scale = Math.min(1, (MAX_CROSSINGS * movement) / sum(wanted));
  const pauses = wanted.map((pause) => pause * scale);

  const riding = movement - sum(pauses);
  const least = Math.min(SHORTEST_LEG, (SHORTEST_SHARE * riding) / distances.length);
  const toShare = riding - least * distances.length;
  let next = MOVEMENT.start;
  return distances.map((metres, leg) => {
    const start = next;
    const share = total > 0 ? metres / total : 1 / distances.length;
    // Exact for the last one, whatever the rounding before.
    const isLast = leg === distances.length - 1;
    const end = isLast ? seconds - MOVEMENT.beforeEnd : start + least + toShare * share;
    next = end + (pauses[leg] ?? 0);
    return { start, end };
  });
}

const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);

/**
 * How far along a leg the traveller is. Each leg starts and ends at rest, like a train: nothing jumps at a change, however
 * different the two speeds are.
 */
export const metresAt = (distance: number, { start, end }: Span, frame: number): number =>
  distance * ease(frame / FPS, start, end);

/** The credit is not here: it is always visible. */
export function textOpacities(frame: number) {
  const seconds = frame / FPS;
  return {
    title: ease(seconds, TITLE.start, TITLE.end),
    details: ease(seconds, DETAILS.start, DETAILS.end),
    distance: ease(seconds, DISTANCE.start, DISTANCE.end),
  };
}

/**
 * Which leg the icon and the texts belong to. During a change, how far the next one has replaced it, from 0 to 1. It
 * happens as the next leg starts: before, during the crossing, the traveller is not yet on that train or ferry.
 */
export function shownLeg(spans: Span[], frame: number): { leg: number; next: number } {
  const seconds = frame / FPS;
  const half = Math.min(HANDOVER, ...spans.map(({ start, end }) => (end - start) / 2));
  const upcoming = spans.findIndex(({ start }, leg) => leg > 0 && seconds < start + half);
  if (upcoming === -1) return { leg: spans.length - 1, next: 0 };
  const { start } = spans[upcoming] as Span;
  return { leg: upcoming - 1, next: ease(seconds, start - half, start + half) };
}

/** The first frame on which the traveller has reached a place of a leg. */
export function arrivalAt(stopMetres: number, distance: number, span: Span, isFirstLeg: boolean): number {
  let frame = isFirstLeg ? 0 : Math.ceil(span.start * FPS);
  while (frame < span.end * FPS && metresAt(distance, span, frame) < stopMetres) frame++;
  return frame;
}

/** A stop appears when the traveller gets there. */
export const stopOpacity = (arrival: number, frame: number): number => ease((frame - arrival) / FPS, 0, STOP_FADE);
