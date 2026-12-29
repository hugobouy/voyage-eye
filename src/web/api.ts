import type {
  ApiError,
  ApiErrorCode,
  Coverage,
  JourneySort,
  NewLeg,
  NewLegOrder,
  NewTrainLeg,
  NewViaPoints,
  SavedJourney,
  SavedLeg,
  Station,
  StopsWithoutTrack,
  TrainQuery,
  TrainSearchResult,
} from '../core/api.ts';
import type { Mode } from '../core/journey.ts';
import { type AddedJourneys, type JourneysFile, MAX_JOURNEYS_FILE_BYTES } from '../core/journeys-file.ts';
import { courseOf } from '../core/legs.ts';
import type { Path, PathFailure, ViaPoint } from '../core/path.ts';
import type { VideoOptions } from '../core/video.ts';

// The only file that talks to the local server. The contract is in docs/in-depth/api.md.

/** "unreachable" also covers answers that are not from our server, such as a proxy error. */
export type FailureCode = ApiErrorCode | 'unreachable';

export class ApiFailure extends Error {
  readonly code: FailureCode;
  readonly field: string | undefined;
  readonly failure: PathFailure | undefined;
  readonly journey: number | undefined;

  constructor(
    code: FailureCode,
    message: string,
    details: Pick<ApiError['error'], 'field' | 'failure' | 'journey'> = {},
  ) {
    super(message);
    this.name = 'ApiFailure';
    this.code = code;
    this.field = details.field;
    this.failure = details.failure;
    this.journey = details.journey;
  }
}

/** The file of the user could not be sent at all. */
export class FileProblem extends Error {
  readonly problem: 'too-large' | 'unreadable';

  constructor(problem: FileProblem['problem']) {
    super(problem);
    this.problem = problem;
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

export async function getCoverage(signal: AbortSignal): Promise<Coverage> {
  const response = await request('/api/coverage', { signal });
  return (await response.json()) as Coverage;
}

/**
 * A form waits for the end of a save, so one without an answer must end too. Saving a train can take 10 seconds, when it is
 * the first to read the timetables.
 */
const SAVE_TIMEOUT_MS = 30_000;

/** Where the content of a form goes. */
export type SaveTarget =
  | { kind: 'new-journey' }
  /** At the end of the journey, after `previous`. */
  | { kind: 'new-leg'; journeyId: string; previous: SavedLeg }
  /** Replaces `leg`. */
  | { kind: 'change'; journeyId: string; leg: SavedLeg };

export function saveTrain(train: NewTrainLeg, target: SaveTarget): Promise<SavedJourney> {
  return sendJson(methodOf(target), `${urlOf(target)}/from-train`, train, inTime());
}

export function saveByHand(leg: NewLeg, target: SaveTarget): Promise<SavedJourney> {
  return sendJson(methodOf(target), urlOf(target), leg, inTime());
}

const inTime = (): RequestInit => ({ signal: AbortSignal.timeout(SAVE_TIMEOUT_MS) });

function methodOf({ kind }: SaveTarget): 'POST' | 'PUT' {
  return kind === 'change' ? 'PUT' : 'POST';
}

function urlOf(target: SaveTarget): string {
  switch (target.kind) {
    case 'new-journey':
      return '/api/journeys';
    case 'new-leg':
      return `${journeyUrl(target.journeyId)}/legs`;
    case 'change':
      return legUrl(target.journeyId, target.leg.id);
  }
}

/** All legs of the journey, in their new order. */
export function saveLegOrder(id: string, legIds: string[]): Promise<SavedJourney> {
  return sendJson('PUT', `${journeyUrl(id)}/legs/order`, { legIds } satisfies NewLegOrder);
}

export async function removeLeg(id: string, legId: string): Promise<SavedJourney> {
  const response = await request(legUrl(id, legId), { method: 'DELETE' });
  return (await response.json()) as SavedJourney;
}

async function sendJson(method: 'POST' | 'PUT', url: string, body: unknown, init?: RequestInit): Promise<SavedJourney> {
  const response = await request(url, {
    ...init,
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (await response.json()) as SavedJourney;
}

export async function listJourneys(sort: JourneySort): Promise<SavedJourney[]> {
  const response = await request(`/api/journeys?${new URLSearchParams({ sort })}`);
  return ((await response.json()) as { journeys: SavedJourney[] }).journeys;
}

export async function getJourney(id: string): Promise<SavedJourney> {
  const response = await request(journeyUrl(id));
  return (await response.json()) as SavedJourney;
}

/** Replaces all via points of the leg. */
export async function saveViaPoints(id: string, leg: SavedLeg, via: ViaPoint[]): Promise<void> {
  await sendJson('PUT', `${legUrl(id, leg.id)}/via`, { via, course: courseOf(leg) } satisfies NewViaPoints);
}

/** Replaces all options of the video. Arrives even if the page is closed or loaded again meanwhile. */
export function saveVideoOptions(id: string, video: VideoOptions): Promise<SavedJourney> {
  return sendJson('PUT', `${journeyUrl(id)}/video`, video, { keepalive: true });
}

export async function findPath(id: string, legId: string, signal: AbortSignal): Promise<Path> {
  const response = await request(`${legUrl(id, legId)}/path`, { signal });
  return (await response.json()) as Path;
}

export async function deleteJourney(id: string): Promise<void> {
  await request(journeyUrl(id), { method: 'DELETE' });
}

export async function getJourneysFile(): Promise<JourneysFile> {
  return (await (await request('/api/journeys-file')).json()) as JourneysFile;
}

/** Sent as it is: the server checks what is in it. */
export async function addJourneysFromFile(file: File): Promise<AddedJourneys> {
  if (file.size > MAX_JOURNEYS_FILE_BYTES) throw new FileProblem('too-large');
  const body = await file.text().catch(() => {
    throw new FileProblem('unreadable');
  });
  const headers = { 'Content-Type': 'application/json' };
  return (await (await request('/api/journeys-file', { method: 'POST', headers, body })).json()) as AddedJourneys;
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
