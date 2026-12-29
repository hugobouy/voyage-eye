import type { NewViaPoints } from '../core/api.ts';
import { type LngLat, MODES } from '../core/journey.ts';
import type { LegCourse } from '../core/legs.ts';
import type { ViaPoint } from '../core/path.ts';
import { InvalidRequestError, parseObject } from './new-journey.ts';

const MAX_VIA_POINTS = 50;

/** Checks a request body, and returns its via points in travel order. */
export function parseNewViaPoints(body: unknown): NewViaPoints {
  const fields = parseObject(body);
  const { via } = fields;
  const course = parseCourse(fields.course);
  if (!Array.isArray(via) || via.length > MAX_VIA_POINTS) {
    throw new InvalidRequestError(`via must be a list of at most ${MAX_VIA_POINTS} points`, 'via');
  }
  const points = via.map((point) => parseViaPoint(point, course.stationIds.length));
  // Points between the same two calls keep the order they were given in.
  return { via: points.sort((a, b) => a.afterCall - b.afterCall), course };
}

function parseCourse(course: unknown): LegCourse {
  const { mode, stationIds } = (course ?? {}) as Record<string, unknown>;
  const known = MODES.find((each) => each === mode);
  if (!known || !Array.isArray(stationIds) || !stationIds.every((id) => typeof id === 'string')) {
    throw new InvalidRequestError('course must have the mode and the stationIds of the leg', 'course');
  }
  return { mode: known, stationIds };
}

function parseViaPoint(point: unknown, callCount: number): ViaPoint {
  const { position, afterCall } = (point ?? {}) as Record<string, unknown>;
  if (!isLngLat(position)) {
    throw new InvalidRequestError('Each via point needs a position, as [longitude, latitude]', 'via');
  }
  if (!isWholeNumber(afterCall) || afterCall < 0 || afterCall > callCount - 2) {
    throw new InvalidRequestError('afterCall must be the index of a call that has a next one', 'via');
  }
  return { position, afterCall };
}

export function isLngLat(value: unknown): value is LngLat {
  return Array.isArray(value) && value.length === 2 && isWithin(value[0], 180) && isWithin(value[1], 90);
}

function isWithin(value: unknown, limit: number): boolean {
  return typeof value === 'number' && Math.abs(value) <= limit;
}

function isWholeNumber(value: unknown): value is number {
  return Number.isInteger(value);
}
