import type { LegSketch, SavedJourney, SavedLeg } from '../core/api.ts';
import { type Call, MODES, type Provenance, type StationRef } from '../core/journey.ts';
import { JOURNEYS_FILE_FORMAT, JOURNEYS_FILE_VERSION, type JourneysFile } from '../core/journeys-file.ts';
import { courseOf, MAX_LEGS } from '../core/legs.ts';
import { type VideoOptions, withoutOldNames } from '../core/video.ts';
import { InvalidRequestError, isCalendarDate, parseObject } from './new-journey.ts';
import { MAX_POINTS, withoutOldSketch } from './sketch.ts';
import { isLngLat, parseNewViaPoints } from './via-points.ts';
import { MAX_STATION_ID, parseVideoOptions } from './video-options.ts';

// A file can come from anywhere, so everything in it is checked, and only what we know is copied from it. Texts are kept as
// they are: the page never reads them as HTML. The checks must accept all that the app saves, or a backup would be useless.

/** More than for a leg entered by hand, because timetables have no limit of ours. */
const MAX_TEXT = 200;
const MAX_CALLS = 200;
const MAX_CREDIT = 1000;
/** Metres. More than twice around the world. */
const MAX_DISTANCE = 100_000_000;

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const SKETCH_KEY = /^[\w-]{16}$/;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/;

/** From the journeys as the store lists them, the last one added first. */
export function toJourneysFile(lastAddedFirst: SavedJourney[]): JourneysFile {
  return { format: JOURNEYS_FILE_FORMAT, version: JOURNEYS_FILE_VERSION, journeys: lastAddedFirst.toReversed() };
}

/** The journeys of a file. Throws when anything in it is wrong. */
export function parseJourneysFile(body: unknown): SavedJourney[] {
  const { format, version, journeys } = parseObject(body);
  if (format !== JOURNEYS_FILE_FORMAT || !Number.isInteger(version) || Number(version) < 1) {
    throw new InvalidRequestError('This is not a file of journeys', 'format');
  }
  // Before the rest, which may be different there.
  if (Number(version) > JOURNEYS_FILE_VERSION) {
    throw new InvalidRequestError('The file was saved by a newer version of Voyage Eye', 'version');
  }
  if (!Array.isArray(journeys)) throw new InvalidRequestError('The file has no list of journeys', 'format');

  const ids = new Set<string>();
  return journeys.map((value, index) => {
    try {
      const journey = parseJourney(value);
      if (ids.has(journey.id)) throw new InvalidRequestError('The same journey is there twice', 'id');
      ids.add(journey.id);
      return journey;
    } catch (error) {
      if (!(error instanceof InvalidRequestError)) throw error;
      throw new InvalidRequestError(`Journey ${index + 1}: ${error.message}`, error.field, index + 1);
    }
  });
}

function parseJourney(value: unknown): SavedJourney {
  const { id, legs: legValues, video } = parseObject(value);
  const legs = parseList(legValues, 1, MAX_LEGS, 'legs').map(parseLeg);
  if (new Set(legs.map((leg) => leg.id)).size < legs.length) {
    throw new InvalidRequestError('Two legs have the same id', 'id');
  }
  return {
    id: parseId(id),
    legs,
    ...(video !== undefined && { video: withoutOldNames(parseVideo(video), legs) }),
  };
}

function parseVideo(value: unknown): VideoOptions {
  try {
    return parseVideoOptions(value);
  } catch (error) {
    if (!(error instanceof InvalidRequestError)) throw error;
    throw new InvalidRequestError(error.message, 'video');
  }
}

function parseLeg(value: unknown): SavedLeg {
  const fields = parseObject(value);
  const mode = MODES.find((known) => known === fields.mode);
  if (!mode) throw new InvalidRequestError(`mode must be one of ${MODES.join(', ')}`, 'mode');
  const leg = {
    id: parseId(fields.id),
    mode,
    ...(fields.operator !== undefined && { operator: parseText(fields.operator, 'operator') }),
    serviceName: parseText(fields.serviceName, 'serviceName'),
    serviceDate: parseDate(fields.serviceDate, 'serviceDate'),
    calls: parseList(fields.calls, 2, MAX_CALLS, 'calls').map(parseCall),
    provenance: parseProvenance(fields.provenance),
  };
  const { via } = parseNewViaPoints({ via: fields.via, course: courseOf(leg) });
  const sketch = fields.sketch === undefined ? undefined : parseSketch(fields.sketch);
  return withoutOldSketch({ ...leg, via, ...(sketch && { sketch }) });
}

function parseCall(value: unknown): Call {
  const { station, arrival, departure } = parseObject(value);
  return {
    station: parseStation(station),
    ...(arrival !== undefined && { arrival: parseTime(arrival, 'arrival') }),
    ...(departure !== undefined && { departure: parseTime(departure, 'departure') }),
  };
}

function parseStation(value: unknown): StationRef {
  const { id, name, position, timeZone } = parseObject(value);
  if (!isLngLat(position)) throw new InvalidRequestError('position must be [longitude, latitude]', 'station');
  if (!isTimeZone(timeZone)) throw new InvalidRequestError('timeZone must be a known name', 'station');
  return { id: parseText(id, 'station', MAX_STATION_ID), name: parseText(name, 'station'), position, timeZone };
}

/** Only what the app itself can write, so that a file never says more about a journey than the app would. */
function parseProvenance(value: unknown): Provenance {
  const { kind, sourceId, snapshotDate, credit, shortCredit } = parseObject(value);
  if (kind === 'manual') {
    const others = [snapshotDate, credit, shortCredit];
    if (sourceId !== 'manual' || others.some((other) => other !== undefined)) {
      throw new InvalidRequestError('A leg entered by hand has no other source', 'provenance');
    }
    return { kind, sourceId };
  }
  // Nothing writes "observed" yet, and a file must not be the first to say that a train really ran.
  if (kind !== 'scheduled' || sourceId === 'manual') {
    throw new InvalidRequestError('A leg is either entered by hand or from a timetable', 'provenance');
  }
  return {
    kind,
    sourceId: parseText(sourceId, 'provenance'),
    snapshotDate: parseDate(snapshotDate, 'provenance'),
    credit: parseText(credit, 'provenance', MAX_CREDIT),
    ...(shortCredit !== undefined && { shortCredit: parseText(shortCredit, 'provenance', MAX_CREDIT) }),
  };
}

function parseSketch(value: unknown): LegSketch {
  const { madeFor, line, distance, isIndicative } = parseObject(value);
  const points = parseList(line, 1, MAX_POINTS, 'sketch');
  if (
    typeof madeFor !== 'string' ||
    !SKETCH_KEY.test(madeFor) ||
    !points.every(isLngLat) ||
    typeof distance !== 'number' ||
    !(distance >= 0 && distance <= MAX_DISTANCE) ||
    (isIndicative !== undefined && isIndicative !== true)
  ) {
    throw new InvalidRequestError('The sketch of a route is damaged', 'sketch');
  }
  return { madeFor, line: points, distance, ...(isIndicative && { isIndicative }) };
}

function parseList(value: unknown, min: number, max: number, field: string): unknown[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    throw new InvalidRequestError(`${field} must be a list of ${min} to ${max}`, field);
  }
  return value;
}

/** Ids of journeys and legs are always made by the store. */
function parseId(value: unknown): string {
  if (typeof value !== 'string' || !ID.test(value)) throw new InvalidRequestError('id must be a UUID', 'id');
  return value;
}

function parseText(value: unknown, field: string, max = MAX_TEXT): string {
  if (typeof value !== 'string' || value.trim() === '' || value.length > max) {
    throw new InvalidRequestError(`${field} must have texts of 1 to ${max} characters`, field);
  }
  return value;
}

function parseDate(value: unknown, field: string): string {
  if (typeof value !== 'string' || !isCalendarDate(value)) {
    throw new InvalidRequestError(`${field} must have a real date, as YYYY-MM-DD`, field);
  }
  return value;
}

function parseTime(value: unknown, field: string): string {
  if (typeof value !== 'string' || !TIME.test(value) || !isAccepted(() => Temporal.Instant.from(value))) {
    throw new InvalidRequestError(`${field} must be a real time, as 2026-12-17T10:00:00+01:00`, field);
  }
  return value;
}

/** Asking whether one exists is slow, and journeys have few of them. */
const knownTimeZones = new Set<string>();

function isTimeZone(value: unknown): value is string {
  // Not "+01:00", which is accepted too, but does not follow summer time.
  if (typeof value !== 'string' || !/^[A-Za-z]/.test(value)) return false;
  if (knownTimeZones.has(value)) return true;
  const isKnown = isAccepted(() => new Intl.DateTimeFormat('en', { timeZone: value }));
  if (isKnown) knownTimeZones.add(value);
  return isKnown;
}

function isAccepted(read: () => unknown): boolean {
  try {
    read();
    return true;
  } catch {
    return false;
  }
}
