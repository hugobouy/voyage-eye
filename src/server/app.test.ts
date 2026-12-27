import { afterEach, expect, test, vi } from 'vitest';
import type { SavedJourney, Station } from '../core/api.ts';
import type { ListedStation } from '../core/station-list.ts';
import { createApp } from './app.ts';
import { openJourneyStore } from './journey-store.ts';
import { createStationDirectory } from './station-directory.ts';

const station = (id: string, name: string): Station => ({
  id,
  name,
  position: [2.37, 48.84],
  timeZone: 'Europe/Paris',
  country: 'FR',
});
const paris = station('t:1', 'Paris Gare de Lyon');
const marseille = station('t:2', 'Marseille St-Charles');
const list: ListedStation[] = [paris, marseille].map((s) => ({ station: s, aliases: [] }));

function setUp(load: () => Promise<ListedStation[]> = async () => list) {
  const journeys = openJourneyStore(':memory:');
  const app = createApp({ stations: createStationDirectory(load), journeys });
  const post = (body: unknown, contentType = 'application/json') =>
    app.request('/api/journeys', {
      method: 'POST',
      headers: { 'content-type': contentType },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  return { app, journeys, post };
}

const valid = { serviceDate: '2026-05-01', serviceName: 'TGV INOUI 6607', stationIds: ['t:1', 't:2'] };

afterEach(() => vi.restoreAllMocks());

test('health endpoint answers', async () => {
  const response = await setUp().app.request('/api/health');
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});

test('searches stations', async () => {
  const { app } = setUp();
  expect(await (await app.request('/api/stations?q=mars')).json()).toEqual({ stations: [marseille] });
  expect(await (await app.request('/api/stations')).json()).toEqual({ stations: [] });
});

test('requests share one load of the station list', async () => {
  const load = vi.fn(async () => list);
  const { app } = setUp(load);
  await Promise.all([app.request('/api/stations?q=paris'), app.request('/api/stations?q=mars')]);
  await app.request('/api/stations?q=lyon');
  expect(load).toHaveBeenCalledTimes(1);
});

test('says when the station list is unavailable, and tries again at the next request', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const load = vi.fn(async () => list).mockRejectedValueOnce(new Error('offline'));
  const { app } = setUp(load);

  const failed = await app.request('/api/stations?q=paris');
  expect(failed.status).toBe(503);
  expect(await failed.json()).toMatchObject({ error: { code: 'stations-unavailable' } });

  const retried = await app.request('/api/stations?q=paris');
  expect(await retried.json()).toEqual({ stations: [paris] });
});

test('creates, lists, reads and deletes a journey', async () => {
  const { app, post } = setUp();
  const created = await post({ ...valid, serviceName: ' TGV INOUI 6607 ', operator: ' SNCF ' });
  expect(created.status).toBe(201);
  const journey = (await created.json()) as SavedJourney;
  const { country: _, ...parisRef } = paris;
  const { country: __, ...marseilleRef } = marseille;
  expect(journey).toEqual({
    id: expect.stringMatching(/^[0-9a-f-]{36}$/),
    mode: 'rail',
    operator: 'SNCF',
    serviceName: 'TGV INOUI 6607',
    serviceDate: '2026-05-01',
    calls: [{ station: parisRef }, { station: marseilleRef }],
    provenance: { kind: 'manual', sourceId: 'manual' },
  });

  const address = `/api/journeys/${journey.id}`;
  expect(await (await app.request('/api/journeys')).json()).toEqual({ journeys: [journey] });
  expect(await (await app.request(address)).json()).toEqual(journey);
  expect((await app.request(address, { method: 'DELETE' })).status).toBe(204);
  expect(await (await app.request('/api/journeys')).json()).toEqual({ journeys: [] });
});

test('an empty operator is left out', async () => {
  const journey = await (await setUp().post({ ...valid, operator: '  ' })).json();
  expect(journey).not.toHaveProperty('operator');
});

test.each([
  ['serviceDate', '2026-02-30'],
  ['serviceDate', '2026-13-01'],
  ['serviceDate', '01/05/2026'],
  ['serviceDate', undefined],
  ['serviceName', '   '],
  ['serviceName', 'x'.repeat(101)],
  ['serviceName', 6607],
  ['operator', 'x'.repeat(101)],
  ['operator', 12],
  ['stationIds', ['t:1']],
  ['stationIds', Array.from({ length: 101 }, (_, i) => (i % 2 ? 't:1' : 't:2'))],
  ['stationIds', ['t:1', 't:1']],
  ['stationIds', ['t:1', 'unknown']],
  ['stationIds', ['t:1', 2]],
  ['stationIds', 't:1'],
])('refuses a journey with a wrong %s: %j', async (field, value) => {
  const { post, journeys } = setUp();
  const response = await post({ ...valid, [field]: value });
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: { code: 'invalid-request', field } });
  expect(journeys.list()).toEqual([]);
});

test('accepts 29 February in a leap year', async () => {
  expect((await setUp().post({ ...valid, serviceDate: '2024-02-29' })).status).toBe(201);
});

test.each([
  ['malformed JSON', '{"serviceDate":', 'application/json'],
  ['no JSON object', '[]', 'application/json'],
  ['null', 'null', 'application/json'],
  ['another content type', JSON.stringify(valid), 'text/plain'],
  ['a body over 64 kB', JSON.stringify({ ...valid, extra: 'x'.repeat(70_000) }), 'application/json'],
])('refuses a request with %s', async (_, body, contentType) => {
  const { post, journeys } = setUp();
  const response = await post(body, contentType);
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: { code: 'invalid-request' } });
  expect(journeys.list()).toEqual([]);
});

test('unknown journeys and addresses are not found', async () => {
  const { app } = setUp();
  for (const [address, method] of [
    ['/api/journeys/none', 'GET'],
    ['/api/journeys/none', 'DELETE'],
    ['/api/nothing', 'GET'],
  ] as const) {
    const response = await app.request(address, { method });
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: 'not-found' } });
  }
});

test('an unexpected error is logged, and its details are not sent', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { app, journeys } = setUp();
  journeys.close();
  const response = await app.request('/api/journeys');
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({ error: { code: 'internal', message: 'Something went wrong in the server' } });
  expect(log).toHaveBeenCalled();
});

test('refuses to answer under another name than this computer', async () => {
  const { app } = setUp();
  expect((await app.request('http://evil.example/api/journeys')).status).toBe(403);
  expect((await app.request('http://127.0.0.1:5173/api/journeys')).status).toBe(200);
});
