import { type Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { ApiError, ApiErrorCode, Coverage, SavedJourney, SavedLeg, StopsWithoutTrack } from '../core/api.ts';
import type { Leg, Mode } from '../core/journey.ts';
import { type AddedJourneys, MAX_JOURNEYS_FILE_BYTES } from '../core/journeys-file.ts';
import { type PathFinder, PathNotFoundError } from '../core/path.ts';
import type { JourneyStore } from './journey-store.ts';
import { parseJourneysFile, toJourneysFile } from './journeys-file.ts';
import { type LazyRailPathFinder, RailNetworkUnavailableError } from './lazy-path-finder.ts';
import { addLeg, ConflictError, orderLegs, removeLeg, replaceLeg, setVia } from './legs.ts';
import {
  InvalidRequestError,
  parseMode,
  parseNewLeg,
  parseNewLegOrder,
  parseNewTrainLeg,
  parseSort,
  parseTrainQuery,
  toLeg,
} from './new-journey.ts';
import { setSketch, sketchOf } from './sketch.ts';
import { type StationDirectory, StationsUnavailableError } from './station-directory.ts';
import type { TrainSearch } from './train-search.ts';
import { parseNewViaPoints } from './via-points.ts';
import { parseVideoOptions } from './video-options.ts';

const MAX_BODY_BYTES = 64 * 1024;
const STATUS = {
  'invalid-request': 400,
  forbidden: 403,
  'not-found': 404,
  conflict: 409,
  'path-not-found': 422,
  'stations-unavailable': 503,
  'rail-network-unavailable': 503,
  internal: 500,
} as const;

const LOCAL_NAMES = new Set(['127.0.0.1', 'localhost']);
/** Most proxies add at least one of these. The browser and the development server of Vite add none. */
const PROXY_HEADERS = ['forwarded', 'via', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'x-real-ip'];
/** Values of the Sec-Fetch-Site header: from our page, or typed in the address bar. */
export const OWN_REQUESTS: ReadonlySet<string | undefined> = new Set([undefined, 'same-origin', 'none']);

interface Services {
  stations: StationDirectory;
  journeys: JourneyStore;
  /** How to find the line of a leg, for each type of transport. */
  paths: Record<Mode, PathFinder> & { rail: LazyRailPathFinder };
  trains: TrainSearch;
  coverage: () => Promise<Coverage>;
}

class NoSuchTrainError extends Error {}

/**
 * A website can point its own name at 127.0.0.1 and would then pass for this app (DNS rebinding). A proxy or a tunnel can
 * open the app to other computers, often by mistake, and call it by its local name.
 */
export function isLocal({ url, headers }: Request): boolean {
  return LOCAL_NAMES.has(new URL(url).hostname) && !PROXY_HEADERS.some((name) => headers.has(name));
}

/** The API described in docs/in-depth/api.md. */
export function createApp({ stations, journeys, paths, trains, coverage }: Services): Hono {
  const app = new Hono();

  app.use(async (c, next) => {
    if (!isLocal(c.req.raw)) return fail(c, 'forbidden', 'Only for this computer');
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

  app.get('/api/coverage', async (c) => c.json(await coverage()));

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

  app.get('/api/journeys', (c) => c.json({ journeys: journeys.list(parseSort(c.req.query('sort'))) }));

  const limitTo = (maxSize: number) =>
    bodyLimit({ maxSize, onError: (c) => fail(c, 'invalid-request', 'The body is too large') });
  const limit = limitTo(MAX_BODY_BYTES);

  app.get('/api/journeys-file', (c) => c.json(toJourneysFile(journeys.list('added'))));

  app.post('/api/journeys-file', limitTo(MAX_JOURNEYS_FILE_BYTES), async (c) => {
    const saved = parseJourneysFile(await readJson(c));
    const added = journeys.addSaved(saved);
    return c.json<AddedJourneys>({ added, alreadyThere: saved.length - added });
  });

  /** The leg typed in the request. `journey` is the one it is for, unless it is new. */
  async function readLeg(c: Context, journey?: SavedJourney): Promise<Leg> {
    const saved = journey?.legs.flatMap(({ calls }) => calls.map(({ station }) => station));
    return toLeg(parseNewLeg(await readJson(c)), stations, saved);
  }

  /** The train chosen in the request, from the timetable itself. */
  async function readTrain(c: Context): Promise<Leg> {
    const { trainId, ...query } = parseNewTrainLeg(await readJson(c));
    const found = (await trains.search(query)).trains.find(({ id }) => id === trainId);
    if (!found) throw new NoSuchTrainError('No such train');
    return found.leg;
  }

  app.post('/api/journeys', limit, async (c) => c.json(journeys.add({ legs: [await readLeg(c)] }), 201));

  app.post('/api/journeys/from-train', limit, async (c) => c.json(journeys.add({ legs: [await readTrain(c)] }), 201));

  app.get('/api/journeys/:id', (c) => {
    const journey = journeys.get(c.req.param('id'));
    return journey ? c.json(journey) : noSuchJourney(c);
  });

  app.put('/api/journeys/:id/video', limit, async (c) => {
    const { id } = c.req.param();
    if (!journeys.get(id)) return noSuchJourney(c);
    const saved = journeys.setVideo(id, parseVideoOptions(await readJson(c)));
    return saved ? c.json(saved) : noSuchJourney(c);
  });

  const findLeg = (id: string, legId: string) => journeys.get(id)?.legs.find((leg) => leg.id === legId);

  app.get('/api/journeys/:id/legs/:legId/path', async (c) => {
    const { id, legId } = c.req.param();
    const leg = findLeg(id, legId);
    if (!leg) return noSuchLeg(c);
    const path = await paths[leg.mode].find(leg.calls, { via: leg.via });
    try {
      // Finding a route can take seconds. The leg may have changed since: then nothing is saved.
      const sketch = sketchOf(leg, path);
      journeys.change(id, (legs) => setSketch(legs, legId, sketch));
    } catch (error) {
      // The route is what was asked for. The sketch is made again the next time.
      console.error('The sketch of a route could not be saved:', error);
    }
    return c.json(path);
  });

  // The legs are read again when they are changed: the journey may have changed while the request was read.
  const add = (c: Context, id: string, leg: Leg) => {
    const saved = journeys.change(id, (legs) => addLeg(legs, leg));
    return saved ? c.json(saved, 201) : noSuchJourney(c);
  };
  const change = (c: Context, id: string, changeLegs: (legs: SavedLeg[]) => SavedLeg[] | undefined) => {
    const saved = journeys.change(id, changeLegs);
    return saved ? c.json(saved) : noSuchLeg(c);
  };

  app.post('/api/journeys/:id/legs', limit, async (c) => {
    const { id } = c.req.param();
    const journey = journeys.get(id);
    return journey ? add(c, id, await readLeg(c, journey)) : noSuchJourney(c);
  });

  app.post('/api/journeys/:id/legs/from-train', limit, async (c) => {
    const { id } = c.req.param();
    return journeys.get(id) ? add(c, id, await readTrain(c)) : noSuchJourney(c);
  });

  // Before the address of a leg, which would take "order" for an id.
  app.put('/api/journeys/:id/legs/order', limit, async (c) => {
    const { id } = c.req.param();
    if (!journeys.get(id)) return noSuchJourney(c);
    const { legIds } = parseNewLegOrder(await readJson(c));
    return change(c, id, (legs) => orderLegs(legs, legIds));
  });

  app.put('/api/journeys/:id/legs/:legId', limit, async (c) => {
    const { id, legId } = c.req.param();
    if (!findLeg(id, legId)) return noSuchLeg(c);
    const leg = await readLeg(c, journeys.get(id));
    return change(c, id, (legs) => replaceLeg(legs, legId, leg));
  });

  app.put('/api/journeys/:id/legs/:legId/from-train', limit, async (c) => {
    const { id, legId } = c.req.param();
    if (!findLeg(id, legId)) return noSuchLeg(c);
    const leg = await readTrain(c);
    return change(c, id, (legs) => replaceLeg(legs, legId, leg));
  });

  app.put('/api/journeys/:id/legs/:legId/via', limit, async (c) => {
    const { id, legId } = c.req.param();
    if (!findLeg(id, legId)) return noSuchLeg(c);
    const points = parseNewViaPoints(await readJson(c));
    return change(c, id, (legs) => setVia(legs, legId, points));
  });

  app.delete('/api/journeys/:id/legs/:legId', (c) => {
    const { id, legId } = c.req.param();
    return change(c, id, (legs) => removeLeg(legs, legId));
  });

  app.delete('/api/journeys/:id', (c) => (journeys.remove(c.req.param('id')) ? c.body(null, 204) : noSuchJourney(c)));

  app.notFound((c) => fail(c, 'not-found', 'No such address'));

  app.onError((error, c) => {
    if (error instanceof InvalidRequestError) {
      const { message, field, journey } = error;
      return fail(c, 'invalid-request', message, { ...(field && { field }), ...(journey && { journey }) });
    }
    if (error instanceof NoSuchTrainError) return fail(c, 'not-found', error.message, { field: 'trainId' });
    if (error instanceof ConflictError) return fail(c, 'conflict', error.message);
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

type ErrorDetails = Pick<ApiError['error'], 'field' | 'failure' | 'journey'>;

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
