import { afterEach, expect, test, vi } from 'vitest';
import type { ApiError, SavedJourney, Station, TrainQuery, TrainSearchResult } from '../core/api.ts';
import { type Path, type PathFinder, PathNotFoundError } from '../core/path.ts';
import type { ListedStation } from '../core/station-list.ts';
import { createApp } from './app.ts';
import { openJourneyStore } from './journey-store.ts';
import { createLazyPathFinder } from './lazy-path-finder.ts';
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

const path: Path = { line: [paris.position, marseille.position], distance: 750_000, passes: [0, 1] };
const finder: PathFinder = { find: async () => path };

const found: TrainSearchResult = {
  trains: [
    {
      id: 'feed/1',
      journey: {
        mode: 'rail',
        serviceName: 'TGV INOUI 6607',
        serviceDate: '2026-05-01',
        calls: [{ station: paris }, { station: marseille }],
        provenance: { kind: 'scheduled', sourceId: 'feed', snapshotDate: '2026-04-30', credit: 'Feed' },
      },
    },
  ],
  timetables: [{ name: 'Feed', credit: 'Feed', snapshotDate: '2026-04-30' }],
};

function setUp(load: () => Promise<ListedStation[]> = async () => list, loadPaths = async () => finder) {
  const journeys = openJourneyStore(':memory:');
  const search = vi.fn(async (_: TrainQuery) => found);
  const app = createApp({
    stations: createStationDirectory(load),
    journeys,
    paths: createLazyPathFinder(loadPaths),
    trains: { search },
  });
  const post = (body: unknown, contentType = 'application/json', address = '/api/journeys') =>
    app.request(address, {
      method: 'POST',
      headers: { 'content-type': contentType },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  const putVia = (id: string, body: unknown) =>
    app.request(`/api/journeys/${id}/via`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  const create = async () => (await (await post(valid)).json()) as SavedJourney;
  return { app, journeys, post, putVia, create, search };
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
    via: [],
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

test('replaces the via points of a journey, in travel order and without unknown fields', async () => {
  const { app, journeys, post, putVia } = setUp();
  const created = await post({ ...valid, stationIds: ['t:1', 't:2', 't:1'] });
  const journey = (await created.json()) as SavedJourney;
  const [a, b, c] = [
    { position: [5, 43], afterCall: 1 },
    { position: [3, 48], afterCall: 0 },
    { position: [4, 47], afterCall: 0 },
  ];
  const response = await putVia(journey.id, { via: [a, { ...b, note: 'x' }, c] });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ...journey, via: [b, c, a] });
  expect(journeys.get(journey.id)).toEqual({ ...journey, via: [b, c, a] });

  expect(await (await putVia(journey.id, { via: [] })).json()).toEqual(journey);
  expect(await (await app.request(`/api/journeys/${journey.id}`)).json()).toEqual(journey);
});

const point = { position: [3, 48], afterCall: 0 };
test.each([
  ['no list', undefined],
  ['more than 50 points', Array(51).fill(point)],
  ['null as a point', [null]],
  ['no position', [{ afterCall: 0 }]],
  ['one coordinate', [{ ...point, position: [3] }]],
  ['three coordinates', [{ ...point, position: [3, 48, 100] }]],
  ['text coordinates', [{ ...point, position: ['3', '48'] }]],
  ['a longitude out of range', [{ ...point, position: [180.1, 48] }]],
  ['a latitude out of range', [{ ...point, position: [3, -90.1] }]],
  ['no afterCall', [{ position: [3, 48] }]],
  ['a negative afterCall', [{ ...point, afterCall: -1 }]],
  ['a fractional afterCall', [{ ...point, afterCall: 0.5 }]],
  ['the last call as afterCall', [{ ...point, afterCall: 1 }]],
])('refuses via points with %s', async (_, via) => {
  const { journeys, putVia, create } = setUp();
  const journey = await create();
  const response = await putVia(journey.id, { via });
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: { code: 'invalid-request', field: 'via' } });
  expect(journeys.get(journey.id)).toEqual(journey);
});

test('gives the path through the calls and via points of a journey', async () => {
  const find = vi.fn(finder.find);
  const { app, putVia, create } = setUp(undefined, async () => ({ find }));
  const { id, calls } = await create();
  await putVia(id, { via: [point] });
  const response = await app.request(`/api/journeys/${id}/path`);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(path);
  expect(find).toHaveBeenCalledWith(calls, { via: [point] });
});

test('says which point has no path', async () => {
  const failure = { reason: 'no-track', point: { kind: 'via', index: 0 } } as const;
  const find = async () => {
    throw new PathNotFoundError(failure);
  };
  const { app, create } = setUp(undefined, async () => ({ find }));
  const response = await app.request(`/api/journeys/${(await create()).id}/path`);
  expect(response.status).toBe(422);
  expect(await response.json()).toMatchObject({ error: { code: 'path-not-found', failure } });
});

test('loads the rail network at the first path request, once for all', async () => {
  const loadPaths = vi.fn(async () => finder);
  const { app, create } = setUp(undefined, loadPaths);
  const address = `/api/journeys/${(await create()).id}/path`;
  expect(loadPaths).not.toHaveBeenCalled();
  await Promise.all([app.request(address), app.request(address)]);
  await app.request(address);
  expect(loadPaths).toHaveBeenCalledTimes(1);
});

test('says when the rail network is unavailable, and tries again at the next request', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const loadPaths = vi.fn(async () => finder).mockRejectedValueOnce(new Error('no file'));
  const { app, create } = setUp(undefined, loadPaths);
  const address = `/api/journeys/${(await create()).id}/path`;

  const failed = await app.request(address);
  expect(failed.status).toBe(503);
  expect(await failed.json()).toMatchObject({ error: { code: 'rail-network-unavailable' } });
  expect(log).toHaveBeenCalled();
  expect((await app.request(address)).status).toBe(200);
});

test('unknown journeys and addresses are not found', async () => {
  const { app } = setUp();
  for (const [address, method] of [
    ['/api/journeys/none', 'GET'],
    ['/api/journeys/none', 'DELETE'],
    ['/api/journeys/none/via', 'PUT'],
    ['/api/journeys/none/path', 'GET'],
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

test('searches trains', async () => {
  const { app, search } = setUp();
  const response = await app.request('/api/trains?date=2026-05-01&from=t:1&to=t:2');
  expect(await response.json()).toEqual(found);
  expect(search).toHaveBeenCalledWith({ date: '2026-05-01', from: 't:1', to: 't:2' });

  const wrong = async (query: string) => {
    const refused = await app.request(`/api/trains?${query}`);
    return ((await refused.json()) as ApiError).error.field;
  };
  expect(await wrong('date=2026-02-30&from=t:1&to=t:2')).toBe('date');
  expect(await wrong('date=2026-05-01&to=t:2')).toBe('from');
  expect(await wrong('date=2026-05-01&from=t:1&to=t:1')).toBe('to');
});

test('saves a train that was found, from the timetable itself', async () => {
  const { journeys, post } = setUp();
  const save = (trainId: string) =>
    post(
      { date: '2026-05-01', from: 't:1', to: 't:2', trainId, serviceName: 'ignored' },
      undefined,
      '/api/journeys/from-train',
    );
  const response = await save('feed/1');
  expect(response.status).toBe(201);
  expect(await response.json()).toMatchObject(found.trains[0]?.journey ?? {});
  expect(journeys.list()).toHaveLength(1);

  expect((await save('feed/2')).status).toBe(404);
  expect(journeys.list()).toHaveLength(1);
});
