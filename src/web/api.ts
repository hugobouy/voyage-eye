import type { ApiError, ApiErrorCode, NewJourney, SavedJourney, Station } from '../core/api.ts';

// The only file that talks to the local server. The contract is in docs/api.md.

/** "unreachable" also covers answers that are not from our server, such as a proxy error. */
export type FailureCode = ApiErrorCode | 'unreachable';

export class ApiFailure extends Error {
  readonly code: FailureCode;
  readonly field: string | undefined;

  constructor(code: FailureCode, message: string, field?: string) {
    super(message);
    this.name = 'ApiFailure';
    this.code = code;
    this.field = field;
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
  throw new ApiFailure(body.error.code, body.error.message, body.error.field);
}

export async function searchStations(query: string, signal: AbortSignal): Promise<Station[]> {
  const response = await request(`/api/stations?${new URLSearchParams({ q: query })}`, { signal });
  return ((await response.json()) as { stations: Station[] }).stations;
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

export async function deleteJourney(id: string): Promise<void> {
  await request(`/api/journeys/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function failureCode(error: unknown): FailureCode {
  return error instanceof ApiFailure ? error.code : 'unreachable';
}
