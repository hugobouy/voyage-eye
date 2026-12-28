import type {
  ApiError,
  ApiErrorCode,
  NewJourney,
  NewTrainJourney,
  NewViaPoints,
  SavedJourney,
  Station,
  StopsWithoutTrack,
  TrainQuery,
  TrainSearchResult,
} from '../core/api.ts';
import type { Mode } from '../core/journey.ts';
import type { Path, PathFailure, ViaPoint } from '../core/path.ts';

// The only file that talks to the local server. The contract is in docs/api.md.

/** "unreachable" also covers answers that are not from our server, such as a proxy error. */
export type FailureCode = ApiErrorCode | 'unreachable';

export class ApiFailure extends Error {
  readonly code: FailureCode;
  readonly field: string | undefined;
  readonly failure: PathFailure | undefined;

  constructor(code: FailureCode, message: string, details: { field?: string; failure?: PathFailure } = {}) {
    super(message);
    this.name = 'ApiFailure';
    this.code = code;
    this.field = details.field;
    this.failure = details.failure;
  }
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch (cause) {
    if (init?.signal?.aborted) throw cause;
    throw new ApiFailure('unreachable', 'No answer from the local server');
  }
  if (response.ok) return response;

  const body = (await response.json().catch(() => null)) as Partial<ApiError> | null;
  if (!body?.error) throw new ApiFailure('unreachable', `Unexpected answer ${response.status}`);
  throw new ApiFailure(body.error.code, body.error.message, body.error);
}

export async function searchStations(query: string, mode: Mode, signal: AbortSignal): Promise<Station[]> {
  const response = await request(`/api/stations?${new URLSearchParams({ q: query, mode })}`, { signal });
  return ((await response.json()) as { stations: Station[] }).stations;
}

/** The ids of the stops of these trains that have no railway in our data. Slow until the rail network is loaded. */
export async function findStopsWithoutTrack({ date, from, to }: TrainQuery, signal: AbortSignal): Promise<string[]> {
  const parameters = new URLSearchParams({ date, from, to });
  const response = await request(`/api/trains/stops-without-track?${parameters}`, { signal });
  return ((await response.json()) as StopsWithoutTrack).stationIds;
}

export async function searchTrains({ date, from, to }: TrainQuery, signal: AbortSignal): Promise<TrainSearchResult> {
  const response = await request(`/api/trains?${new URLSearchParams({ date, from, to })}`, { signal });
  return (await response.json()) as TrainSearchResult;
}

export async function saveTrain(train: NewTrainJourney): Promise<SavedJourney> {
  const response = await request('/api/journeys/from-train', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(train),
  });
  return (await response.json()) as SavedJourney;
}

export async function listJourneys(): Promise<SavedJourney[]> {
  const response = await request('/api/journeys');
  return ((await response.json()) as { journeys: SavedJourney[] }).journeys;
}

export async function saveJourney(journey: NewJourney): Promise<SavedJourney> {
  const response = await request('/api/journeys', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(journey),
  });
  return (await response.json()) as SavedJourney;
}

export async function getJourney(id: string): Promise<SavedJourney> {
  const response = await request(journeyUrl(id));
  return (await response.json()) as SavedJourney;
}

/** Replaces all via points of the leg. */
export async function saveViaPoints(id: string, legId: string, via: ViaPoint[]): Promise<void> {
  await request(`${legUrl(id, legId)}/via`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ via } satisfies NewViaPoints),
  });
}

export async function findPath(id: string, legId: string, signal: AbortSignal): Promise<Path> {
  const response = await request(`${legUrl(id, legId)}/path`, { signal });
  return (await response.json()) as Path;
}

export async function deleteJourney(id: string): Promise<void> {
  await request(journeyUrl(id), { method: 'DELETE' });
}

function journeyUrl(id: string): string {
  return `/api/journeys/${encodeURIComponent(id)}`;
}

function legUrl(id: string, legId: string): string {
  return `${journeyUrl(id)}/legs/${encodeURIComponent(legId)}`;
}

export function failureCode(error: unknown): FailureCode {
  return error instanceof ApiFailure ? error.code : 'unreachable';
}
