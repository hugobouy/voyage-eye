import { type Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { ApiError, ApiErrorCode } from '../core/api.ts';
import type { JourneyStore } from './journey-store.ts';
import { InvalidRequestError, parseNewJourney, toJourney } from './new-journey.ts';
import { type StationDirectory, StationsUnavailableError } from './station-directory.ts';

const MAX_BODY_BYTES = 64 * 1024;
const STATUS = {
  'invalid-request': 400,
  forbidden: 403,
  'not-found': 404,
  'stations-unavailable': 503,
  internal: 500,
} as const;

const LOCAL_NAMES = new Set(['127.0.0.1', 'localhost']);

/** The API described in docs/api.md. */
export function createApp({ stations, journeys }: { stations: StationDirectory; journeys: JourneyStore }): Hono {
  const app = new Hono();

  // A website can point its own name at 127.0.0.1 and would then pass for this app (DNS rebinding).
  app.use(async (c, next) => {
    if (!LOCAL_NAMES.has(new URL(c.req.url).hostname)) return fail(c, 'forbidden', 'Only for this computer');
    await next();
  });

  app.get('/api/health', (c) => c.json({ status: 'ok' }));

  app.get('/api/stations', async (c) => c.json({ stations: await stations.search(c.req.query('q') ?? '') }));

  app.get('/api/journeys', (c) => c.json({ journeys: journeys.list() }));

  const limit = bodyLimit({
    maxSize: MAX_BODY_BYTES,
    onError: (c) => fail(c, 'invalid-request', 'The body is too large'),
  });
  app.post('/api/journeys', limit, async (c) => {
    const request = parseNewJourney(await readJson(c));
    return c.json(journeys.add(await toJourney(request, stations)), 201);
  });

  app.get('/api/journeys/:id', (c) => {
    const journey = journeys.get(c.req.param('id'));
    return journey ? c.json(journey) : fail(c, 'not-found', 'No such journey');
  });

  app.delete('/api/journeys/:id', (c) =>
    journeys.remove(c.req.param('id')) ? c.body(null, 204) : fail(c, 'not-found', 'No such journey'),
  );

  app.notFound((c) => fail(c, 'not-found', 'No such address'));

  app.onError((error, c) => {
    if (error instanceof InvalidRequestError) return fail(c, 'invalid-request', error.message, error.field);
    if (error instanceof StationsUnavailableError) return fail(c, 'stations-unavailable', error.message);
    console.error(error);
    return fail(c, 'internal', 'Something went wrong in the server');
  });

  return app;
}

function fail(c: Context, code: ApiErrorCode, message: string, field?: string) {
  return c.json<ApiError>({ error: { code, message, ...(field && { field }) } }, STATUS[code]);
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
