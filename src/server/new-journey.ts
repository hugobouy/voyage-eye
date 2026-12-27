import type { NewJourney, NewTrainJourney, Station, TrainQuery } from '../core/api.ts';
import { type Journey, MODES, type Mode } from '../core/journey.ts';
import type { StationDirectory } from './station-directory.ts';

const MAX_TEXT = 100;
const MIN_STATIONS = 2;
const MAX_STATIONS = 100;

/** The request is wrong. `field` names what to correct, when it is one field. */
export class InvalidRequestError extends Error {
  readonly field: string | undefined;

  constructor(message: string, field?: string) {
    super(message);
    this.field = field;
  }
}

export function parseObject(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new InvalidRequestError('The body must be a JSON object');
  }
  return body as Record<string, unknown>;
}

/** Checks a request body, and returns it with its texts trimmed. */
export function parseNewJourney(body: unknown): NewJourney & { mode: Mode } {
  const { mode, serviceDate, serviceName, operator, stationIds } = parseObject(body);

  if (typeof serviceDate !== 'string' || !isCalendarDate(serviceDate)) {
    throw new InvalidRequestError('serviceDate must be a real date, as YYYY-MM-DD', 'serviceDate');
  }
  const name = parseText(serviceName, 'serviceName');
  if (name === '') throw new InvalidRequestError('serviceName is required', 'serviceName');
  const company = operator === undefined ? '' : parseText(operator, 'operator');

  if (!Array.isArray(stationIds) || !stationIds.every((id) => typeof id === 'string')) {
    throw new InvalidRequestError('stationIds must be a list of station ids', 'stationIds');
  }
  if (stationIds.length < MIN_STATIONS || stationIds.length > MAX_STATIONS) {
    throw new InvalidRequestError(`stationIds must have ${MIN_STATIONS} to ${MAX_STATIONS} stations`, 'stationIds');
  }
  if (stationIds.some((id, i) => id === stationIds[i - 1])) {
    throw new InvalidRequestError('stationIds has the same station twice in a row', 'stationIds');
  }

  return {
    mode: parseMode(mode),
    serviceDate,
    serviceName: name,
    ...(company && { operator: company }),
    stationIds,
  };
}

/** A request without a type of transport is about trains. */
export function parseMode(value: unknown): Mode {
  const mode = value === undefined ? 'rail' : MODES.find((known) => known === value);
  if (!mode) throw new InvalidRequestError(`mode must be one of ${MODES.join(', ')}`, 'mode');
  return mode;
}

export function parseTrainQuery({ date, from, to }: Record<string, unknown>): TrainQuery {
  if (typeof date !== 'string' || !isCalendarDate(date)) {
    throw new InvalidRequestError('date must be a real date, as YYYY-MM-DD', 'date');
  }
  if (typeof from !== 'string' || from === '') throw new InvalidRequestError('from must be a station id', 'from');
  if (typeof to !== 'string' || to === '') throw new InvalidRequestError('to must be a station id', 'to');
  if (from === to) throw new InvalidRequestError('from and to are the same station', 'to');
  return { date, from, to };
}

export function parseNewTrainJourney(body: unknown): NewTrainJourney {
  const fields = parseObject(body);
  const query = parseTrainQuery(fields);
  if (typeof fields.trainId !== 'string') throw new InvalidRequestError('trainId must be a text', 'trainId');
  return { ...query, trainId: fields.trainId };
}

/** Replaces station ids by a copy of each station, so that a later station list does not change the journey. */
export async function toJourney(request: NewJourney & { mode: Mode }, stations: StationDirectory): Promise<Journey> {
  const { stationIds, ...service } = request;
  const found = await Promise.all(stationIds.map((id) => stations.find(id, request.mode)));
  return {
    ...service,
    calls: found.map((station) => {
      if (!station) throw new InvalidRequestError('stationIds has an unknown station', 'stationIds');
      return { station: toStationRef(station) };
    }),
    provenance: { kind: 'manual', sourceId: 'manual' },
  };
}

export function toStationRef({ id, name, position, timeZone }: Station) {
  return { id, name, position, timeZone };
}

function parseText(value: unknown, field: string): string {
  const text = typeof value === 'string' ? value.trim() : undefined;
  if (text === undefined || text.length > MAX_TEXT) {
    throw new InvalidRequestError(`${field} must be a text of at most ${MAX_TEXT} characters`, field);
  }
  return text;
}

function isCalendarDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  // JavaScript may read 30 February as 2 March, so compare with what was typed.
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}
