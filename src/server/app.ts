import { type Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { ApiError, ApiErrorCode, StopsWithoutTrack } from '../core/api.ts';
import type { Mode } from '../core/journey.ts';
import { type PathFinder, PathNotFoundError } from '../core/path.ts';
import type { JourneyStore } from './journey-store.ts';
import { type LazyRailPathFinder, RailNetworkUnavailableError } from './lazy-path-finder.ts';
import {
  InvalidRequestError,
  parseMode,
  parseNewJourney,
  parseNewTrainJourney,
  parseTrainQuery,
  toLeg,
} from './new-journey.ts';
import { type StationDirectory, StationsUnavailableError } from './station-directory.ts';
import type { TrainSearch } from './train-search.ts';
import { parseNewViaPoints } from './via-points.ts';

const MAX_BODY_BYTES = 64 * 1024;
const STATUS = {
  'invalid-request': 400,
  forbidden: 403,
  'not-found': 404,
  'path-not-found': 422,
  'stations-unavailable': 503,
  'rail-network-unavailable': 503,
  internal: 500,
} as const;

const LOCAL_NAMES = new Set(['127.0.0.1', 'localhost']);
/** Values of the Sec-Fetch-Site header: from our page, or typed in the address bar. */
const OWN_REQUESTS = new Set([undefined, 'same-origin', 'none']);

interface Services {
  stations: StationDirectory;
  journeys: JourneyStore;
  /** How to find the line of a leg, for each type of transport. */
  paths: Record<Mode, PathFinder> & { rail: LazyRailPathFinder };
  trains: TrainSearch;
}

/** The API described in docs/api.md. */
export function createApp({ stations, journeys, paths, trains }: Services): Hono {
  const app = new Hono();

  // A website can point its own name at 127.0.0.1 and would then pass for this app (DNS rebinding).
  app.use(async (c, next) => {
    if (!LOCAL_NAMES.has(new URL(c.req.url).hostname)) return fail(c, 'forbidden', 'Only for this computer');
    // Any website can make the browser call this address, for example as a picture. It cannot read the answer, but a
    // search loads large files. Browsers say where a request comes from; other programs send nothing.
    if (!OWN_REQUESTS.has(c.req.header('sec-fetch-site'))) return fail(c, 'forbidden', 'Only for the page of this app');
    await next();
  });

  app.get('/api/health', (c) => c.json({ status: 'ok' }));

  app.get('/api/stations', async (c) => {
    const { q = '', mode } = c.req.query();
    return c.json({ stations: await stations.search(q, parseMode(mode)) });
  });

  app.get('/api/trains', async (c) => c.json(await trains.search(parseTrainQuery(c.req.query()))));

  // Apart from the search, which must not wait for the rail network.
  app.get('/api/trains/stops-without-track', async (c) => {
    const { trains: found } = await trains.search(parseTrainQuery(c.req.query()));
    const stops = new Map(found.flatMap(({ leg }) => leg.calls.map(({ station }) => [station.id, station])));
    const stationIds: string[] = [];
    for (const { id, position } of stops.values()) {
      if (!(await paths.rail.hasTrackNear(position))) stationIds.push(id);
    }
    return c.json<StopsWithoutTrack>({ stationIds });
  });

  app.get('/api/journeys', (c) => c.json({ journeys: journeys.list() }));

  const limit = bodyLimit({
    maxSize: MAX_BODY_BYTES,
    onError: (c) => fail(c, 'invalid-request', 'The body is too large'),
  });
  app.post('/api/journeys', limit, async (c) => {
    const request = parseNewJourney(await readJson(c));
    return c.json(journeys.add({ legs: [await toLeg(request, stations)] }), 201);
  });

  app.post('/api/journeys/from-train', limit, async (c) => {
    const { trainId, ...query } = parseNewTrainJourney(await readJson(c));
    const found = (await trains.search(query)).trains.find(({ id }) => id === trainId);
    return found ? c.json(journeys.add({ legs: [found.leg] }), 201) : fail(c, 'not-found', 'No such train');
  });

  app.get('/api/journeys/:id', (c) => {
    const journey = journeys.get(c.req.param('id'));
    return journey ? c.json(journey) : noSuchJourney(c);
  });

  const findLeg = (id: string, legId: string) => journeys.get(id)?.legs.find((leg) => leg.id === legId);

  app.put('/api/journeys/:id/legs/:legId/via', limit, async (c) => {
    const { id, legId } = c.req.param();
    const leg = findLeg(id, legId);
    if (!leg) return noSuchLeg(c);
    const { via } = parseNewViaPoints(await readJson(c), leg.calls.length);
    // The journey may have been deleted while the body was read.
    const saved = journeys.setVia(id, legId, via);
    return saved ? c.json(saved) : noSuchLeg(c);
  });

  app.get('/api/journeys/:id/legs/:legId/path', async (c) => {
    const { id, legId } = c.req.param();
    const leg = findLeg(id, legId);
    if (!leg) return noSuchLeg(c);
    return c.json(await paths[leg.mode].find(leg.calls, { via: leg.via }));
  });

  app.delete('/api/journeys/:id', (c) => (journeys.remove(c.req.param('id')) ? c.body(null, 204) : noSuchJourney(c)));

  app.notFound((c) => fail(c, 'not-found', 'No such address'));

  app.onError((error, c) => {
    if (error instanceof InvalidRequestError) {
      return fail(c, 'invalid-request', error.message, error.field ? { field: error.field } : {});
    }
    if (error instanceof PathNotFoundError) {
      return fail(c, 'path-not-found', error.message, { failure: error.failure });
    }
    if (error instanceof StationsUnavailableError) return fail(c, 'stations-unavailable', error.message);
    if (error instanceof RailNetworkUnavailableError) return fail(c, 'rail-network-unavailable', error.message);
    console.error(error);
    return fail(c, 'internal', 'Something went wrong in the server');
  });

  return app;
}

type ErrorDetails = Pick<ApiError['error'], 'field' | 'failure'>;

function fail(c: Context, code: ApiErrorCode, message: string, details: ErrorDetails = {}) {
  return c.json<ApiError>({ error: { code, message, ...details } }, STATUS[code]);
}

function noSuchJourney(c: Context) {
  return fail(c, 'not-found', 'No such journey');
}

function noSuchLeg(c: Context) {
  return fail(c, 'not-found', 'No such journey, or no such leg in it');
}

async function readJson(c: Context): Promise<unknown> {
  // Browsers let any website post a form or plain text to this server, but not this content type.
  const contentType = c.req.header('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (contentType !== 'application/json') {
    throw new InvalidRequestError('The content type must be application/json');
  }
  const text = await c.req.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new InvalidRequestError('The body is not valid JSON');
  }
}
