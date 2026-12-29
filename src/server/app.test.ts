import { afterEach, describe, expect, test, vi } from 'vitest';
import type {
  ApiError,
  Coverage,
  SavedJourney,
  SavedLeg,
  Station,
  TrainQuery,
  TrainSearchResult,
} from '../core/api.ts';
import type { LngLat } from '../core/journey.ts';
import { courseOf } from '../core/legs.ts';
import { type Path, PathNotFoundError, type ViaPoint } from '../core/path.ts';
import type { ListedStation } from '../core/station-list.ts';
import type { VideoOptions } from '../core/video.ts';
import { indicativePathFinder } from '../modes/indicative/path-finder.ts';
import type { RailPathFinder } from '../modes/rail/path-finder.ts';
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

const holyheadPort: Station = { ...station('port:1', 'Holyhead Port'), position: [-4.62, 53.31], country: 'GB' };
const holyhead: Station = { ...station('t:3', 'Holyhead'), position: [-4.63, 53.3], country: 'GB' };
const dublinPort: Station = { ...station('port:2', 'Dublin Port'), position: [-6.21, 53.35], country: 'IE' };
const ports: ListedStation[] = [holyheadPort, dublinPort].map((s) => ({ station: s, aliases: [] }));

const path: Path = { line: [paris.position, marseille.position], distance: 750_000, passes: [0, 1] };
const finder: RailPathFinder = { find: async () => path, hasTrackNear: () => true };

const found: TrainSearchResult = {
  trains: [
    {
      id: 'feed/1',
      leg: {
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

const coverage: Coverage = { countries: [], timetables: [{ name: 'Feed' }], hasRailNetwork: false };

function setUp(load: () => Promise<ListedStation[]> = async () => list, loadPaths = async () => finder) {
  const journeys = openJourneyStore(':memory:');
  const search = vi.fn(async (_: TrainQuery) => found);
  const app = createApp({
    stations: createStationDirectory(load, ports),
    journeys,
    paths: { rail: createLazyPathFinder(loadPaths), ferry: indicativePathFinder, bus: indicativePathFinder },
    trains: { search },
    coverage: async () => coverage,
  });
  const post = (body: unknown, contentType = 'application/json', address = '/api/journeys') =>
    app.request(address, {
      method: 'POST',
      headers: { 'content-type': contentType },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  const send = async (method: string, address: string, body?: unknown) => {
    const response = await app.request(address, {
      method,
      headers: { 'content-type': 'application/json' },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: (await response.json()) as SavedJourney & ApiError };
  };
  /** As a page that shows the journey like this does. */
  const putVia = (journey: SavedJourney, body: object) =>
    app.request(`${legAddress(journey)}/via`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ course: courseOf(firstLeg(journey)), ...body }),
    });
  const create = async () => (await (await post(valid)).json()) as SavedJourney;
  return { app, journeys, post, send, putVia, create, search };
}

/** Of its only leg. */
const firstLeg = ({ legs }: SavedJourney) => legs[0] as SavedLeg;
const legAddress = (journey: SavedJourney) => `/api/journeys/${journey.id}/legs/${firstLeg(journey).id}`;

const withLeg = (journey: SavedJourney, change: Partial<SavedLeg>): SavedJourney => ({
  ...journey,
  legs: [{ ...firstLeg(journey), ...change }],
});

const valid = { serviceDate: '2026-05-01', serviceName: 'TGV INOUI 6607', stationIds: ['t:1', 't:2'] };

afterEach(() => vi.restoreAllMocks());

test('health endpoint answers', async () => {
  const response = await setUp().app.request('/api/health');
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});

test('says what is covered', async () => {
  const response = await setUp().app.request('/api/coverage');
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(coverage);
});

test('searches stations', async () => {
  const { app } = setUp();
  expect(await (await app.request('/api/stations?q=mars')).json()).toEqual({ stations: [marseille] });
  expect(await (await app.request('/api/stations')).json()).toEqual({ stations: [] });
});

test('searches ports for a ferry only, before stations', async () => {
  const { app } = setUp(async () => [...list, { station: holyhead, aliases: [] }]);
  const search = async (query: string) => (await app.request(`/api/stations?${query}`)).json();
  expect(await search('q=holy&mode=ferry')).toEqual({ stations: [holyheadPort, holyhead] });
  expect(await search('q=holy&mode=bus')).toEqual({ stations: [holyhead] });
  expect(await search('q=holy')).toEqual({ stations: [holyhead] });
  expect(await search('q=holy&mode=plane')).toMatchObject({ error: { field: 'mode' } });
});

test('a ferry needs neither the station list nor the rail network', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const offline = async () => {
    throw new Error('offline');
  };
  const { app, post, putVia } = setUp(offline, offline);
  expect((await app.request('/api/stations?q=holy&mode=ferry')).status).toBe(200);

  const ferry = { mode: 'ferry', serviceDate: '2026-05-01', serviceName: 'Ulysses' };
  const created = await post({ ...ferry, stationIds: ['port:1', 'port:2'] });
  expect(created.status).toBe(201);
  const journey = (await created.json()) as SavedJourney;
  expect(journey).toMatchObject({
    legs: [{ mode: 'ferry', calls: [{ station: { id: 'port:1' } }, { station: { id: 'port:2' } }] }],
  });

  await putVia(journey, { via: [{ position: [-5, 53.5], afterCall: 0 }] });
  const response = await app.request(`${legAddress(journey)}/path`);
  expect(response.status).toBe(200);
  const found = (await response.json()) as Path;
  expect(found.isIndicative).toBe(true);
  expect(found.passes.map((index) => found.line[index])).toEqual([
    [-4.62, 53.31],
    [-5, 53.5],
    [-6.21, 53.35],
  ]);
});

test('a bus stops at stations, and a port is no stop for a bus or a train', async () => {
  const { post } = setUp();
  expect((await post({ ...valid, mode: 'bus' })).status).toBe(201);
  for (const mode of ['bus', 'rail']) {
    const refused = await post({ ...valid, mode, stationIds: ['t:1', 'port:2'] });
    expect(await refused.json()).toMatchObject({ error: { field: 'stationIds' } });
  }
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
    legs: [
      {
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        mode: 'rail',
        operator: 'SNCF',
        serviceName: 'TGV INOUI 6607',
        serviceDate: '2026-05-01',
        calls: [{ station: parisRef }, { station: marseilleRef }],
        provenance: { kind: 'manual', sourceId: 'manual' },
        via: [],
      },
    ],
  });

  const address = `/api/journeys/${journey.id}`;
  expect(await (await app.request('/api/journeys')).json()).toEqual({ journeys: [journey] });
  expect(await (await app.request(address)).json()).toEqual(journey);
  expect((await app.request(address, { method: 'DELETE' })).status).toBe(204);
  expect(await (await app.request('/api/journeys')).json()).toEqual({ journeys: [] });
});

test('an empty operator is left out', async () => {
  const journey = (await (await setUp().post({ ...valid, operator: '  ' })).json()) as SavedJourney;
  expect(firstLeg(journey)).not.toHaveProperty('operator');
});

test.each([
  ['mode', 'plane'],
  ['mode', null],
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

test('replaces the via points of a leg, in travel order and without unknown fields', async () => {
  const { app, journeys, post, putVia } = setUp();
  const created = await post({ ...valid, stationIds: ['t:1', 't:2', 't:1'] });
  const journey = (await created.json()) as SavedJourney;
  const [a, b, c]: [ViaPoint, ViaPoint, ViaPoint] = [
    { position: [5, 43], afterCall: 1 },
    { position: [3, 48], afterCall: 0 },
    { position: [4, 47], afterCall: 0 },
  ];
  const response = await putVia(journey, { via: [a, { ...b, note: 'x' }, c] });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(withLeg(journey, { via: [b, c, a] }));
  expect(journeys.get(journey.id)).toEqual(withLeg(journey, { via: [b, c, a] }));

  expect(await (await putVia(journey, { via: [] })).json()).toEqual(journey);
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
  const response = await putVia(journey, { via });
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: { code: 'invalid-request', field: 'via' } });
  expect(journeys.get(journey.id)).toEqual(journey);
});

test.each([
  ['no course', undefined],
  ['an unknown type of transport', { mode: 'plane', stationIds: ['t:1', 't:2'] }],
  ['no stations', { mode: 'rail' }],
])('refuses via points with %s', async (_, course) => {
  const { journeys, putVia, create } = setUp();
  const journey = await create();
  const response = await putVia(journey, { via: [point], course });
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: { code: 'invalid-request', field: 'course' } });
  expect(journeys.get(journey.id)).toEqual(journey);
});

test.each([
  ['stations', { stationIds: ['t:2', 't:1'] }],
  ['fewer stations', { stationIds: ['t:1', 't:2', 't:1'] }],
  ['type of transport', { mode: 'bus' }],
])('refuses via points placed for other %s than the leg has now', async (_, placedFor) => {
  const { journeys, putVia, create } = setUp();
  const journey = await create();
  const course = { ...courseOf(firstLeg(journey)), ...placedFor };
  const response = await putVia(journey, { via: [{ ...point, afterCall: course.stationIds.length - 2 }], course });
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({ error: { code: 'conflict' } });
  expect(journeys.get(journey.id)).toEqual(journey);
});

test('gives the path through the calls and via points of a leg', async () => {
  const find = vi.fn(finder.find);
  const { app, putVia, create } = setUp(undefined, async () => ({ ...finder, find }));
  const journey = await create();
  await putVia(journey, { via: [point] });
  const response = await app.request(`${legAddress(journey)}/path`);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(path);
  expect(find).toHaveBeenCalledWith(firstLeg(journey).calls, { via: [point] });
});

test('says which point has no path', async () => {
  const failure = { reason: 'no-track', point: { kind: 'via', index: 0 } } as const;
  const find = async () => {
    throw new PathNotFoundError(failure);
  };
  const { app, create } = setUp(undefined, async () => ({ ...finder, find }));
  const response = await app.request(`${legAddress(await create())}/path`);
  expect(response.status).toBe(422);
  expect(await response.json()).toMatchObject({ error: { code: 'path-not-found', failure } });
});

test('loads the rail network at the first path request, once for all', async () => {
  const loadPaths = vi.fn(async () => finder);
  const { app, create } = setUp(undefined, loadPaths);
  const address = `${legAddress(await create())}/path`;
  expect(loadPaths).not.toHaveBeenCalled();
  await Promise.all([app.request(address), app.request(address)]);
  await app.request(address);
  expect(loadPaths).toHaveBeenCalledTimes(1);
});

test('says when the rail network is unavailable, and tries again at the next request', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const loadPaths = vi.fn(async () => finder).mockRejectedValueOnce(new Error('no file'));
  const { app, create } = setUp(undefined, loadPaths);
  const address = `${legAddress(await create())}/path`;

  const failed = await app.request(address);
  expect(failed.status).toBe(503);
  expect(await failed.json()).toMatchObject({ error: { code: 'rail-network-unavailable' } });
  expect(log).toHaveBeenCalled();
  expect((await app.request(address)).status).toBe(200);
});

test('unknown journeys, legs and addresses are not found', async () => {
  const { app, create } = setUp();
  const [journey, other] = [await create(), await create()];
  const legOfAnother = `/api/journeys/${journey.id}/legs/${firstLeg(other).id}`;
  for (const [address, method] of [
    ['/api/journeys/none', 'GET'],
    ['/api/journeys/none', 'DELETE'],
    ['/api/journeys/none/video', 'PUT'],
    [`/api/journeys/none/legs/${firstLeg(journey).id}/via`, 'PUT'],
    [`/api/journeys/none/legs/${firstLeg(journey).id}/path`, 'GET'],
    [`${legOfAnother}/via`, 'PUT'],
    [`${legOfAnother}/path`, 'GET'],
    // Where they were before journeys had legs.
    [`/api/journeys/${journey.id}/via`, 'PUT'],
    [`/api/journeys/${journey.id}/path`, 'GET'],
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

test('refuses to answer through a proxy, which can call it by the name of this computer', async () => {
  const { app } = setUp();
  const through = (header: string) => app.request('/api/journeys', { headers: { [header]: '192.0.2.1' } });
  for (const header of ['Forwarded', 'Via', 'X-Forwarded-For', 'X-Forwarded-Host', 'X-Forwarded-Proto', 'X-Real-IP']) {
    expect((await through(header)).status, header).toBe(403);
  }
});

test('refuses requests made by other websites', async () => {
  const { app } = setUp();
  const from = (site: string) => app.request('/api/journeys', { headers: { 'sec-fetch-site': site } });
  expect((await from('cross-site')).status).toBe(403);
  // Another local project, on another port.
  expect((await from('same-site')).status).toBe(403);
  expect((await from('same-origin')).status).toBe(200);
  expect((await from('none')).status).toBe(200);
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
  expect(await response.json()).toMatchObject({ legs: [found.trains[0]?.leg] });
  expect(journeys.list()).toHaveLength(1);

  expect((await save('feed/2')).status).toBe(404);
  expect(journeys.list()).toHaveLength(1);
});

const trainQuery = 'date=2026-05-01&from=t:1&to=t:2';

test('names the stops of the found trains that have no railway nearby', async () => {
  const hasTrackNear = ([longitude]: LngLat) => longitude !== 5.38;
  const { app, search } = setUp(undefined, async () => ({ ...finder, hasTrackNear }));
  const farAway = { ...marseille, position: [5.38, 43.3] as LngLat };
  const [train] = found.trains;
  if (!train) throw new Error('No train');
  const calls = [{ station: paris }, { station: farAway }];
  search.mockResolvedValue({ ...found, trains: [{ ...train, leg: { ...train.leg, calls } }] });
  const response = await app.request(`/api/trains/stops-without-track?${trainQuery}`);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ stationIds: ['t:2'] });
});

test('searches trains without waiting for the rail network, and without needing it', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const loadPaths = vi.fn(async () => {
    throw new Error('no file');
  });
  const { app } = setUp(undefined, loadPaths);
  expect((await app.request(`/api/trains?${trainQuery}`)).status).toBe(200);
  expect(loadPaths).not.toHaveBeenCalled();

  const response = await app.request(`/api/trains/stops-without-track?${trainQuery}`);
  expect(response.status).toBe(503);
  expect(await response.json()).toMatchObject({ error: { code: 'rail-network-unavailable' } });
});

describe('the legs of a journey', () => {
  const bus = { mode: 'bus', serviceDate: '2026-05-02', serviceName: 'Bus', stationIds: ['t:2', 't:1'] };
  const train = { date: '2026-05-01', from: 't:1', to: 't:2', trainId: 'feed/1' };
  const legsOf = ({ id }: SavedJourney) => `/api/journeys/${id}/legs`;
  const idsOf = ({ legs }: SavedJourney) => legs.map(({ id }) => id);

  test('adds legs at the end, by hand and from a timetable', async () => {
    const { journeys, send, create } = setUp();
    const journey = await create();
    const byHand = await send('POST', legsOf(journey), bus);
    expect(byHand.status).toBe(201);
    expect(byHand.body).toMatchObject({
      id: journey.id,
      legs: [firstLeg(journey), { mode: 'bus', provenance: { kind: 'manual' }, via: [] }],
    });
    const fromTrain = await send('POST', `${legsOf(journey)}/from-train`, train);
    expect(fromTrain.status).toBe(201);
    expect(fromTrain.body.legs).toEqual([
      ...byHand.body.legs,
      { ...found.trains[0]?.leg, id: expect.any(String), via: [] },
    ]);
    expect(new Set(idsOf(fromTrain.body)).size).toBe(3);
    expect(journeys.get(journey.id)).toEqual(fromTrain.body);
  });

  test('refuses to add a wrong leg, an unknown train, and more than 20 legs', async () => {
    const { journeys, send, create } = setUp();
    const journey = await create();
    expect(await send('POST', legsOf(journey), { ...bus, serviceName: '' })).toMatchObject({
      status: 400,
      body: { error: { field: 'serviceName' } },
    });
    expect(await send('POST', `${legsOf(journey)}/from-train`, { ...train, trainId: 'feed/2' })).toMatchObject({
      status: 404,
      body: { error: { code: 'not-found', field: 'trainId' } },
    });
    expect(journeys.get(journey.id)).toEqual(journey);

    for (let count = 1; count < 20; count += 1) await send('POST', legsOf(journey), bus);
    for (const [address, body] of [
      [legsOf(journey), bus],
      [`${legsOf(journey)}/from-train`, train],
    ] as const) {
      expect(await send('POST', address, body)).toMatchObject({ status: 409, body: { error: { code: 'conflict' } } });
    }
    expect(journeys.get(journey.id)?.legs).toHaveLength(20);
  });

  test('changes a leg, which keeps its id, and its via points as long as it goes the same way', async () => {
    const { send, putVia, create } = setUp();
    const journey = await create();
    const { id } = firstLeg(journey);
    await putVia(journey, { via: [point] });

    const renamed = await send('PUT', `${legsOf(journey)}/${id}`, { ...valid, serviceName: 'TER 1' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.legs).toMatchObject([{ id, serviceName: 'TER 1', via: [point] }]);

    const byBus = await send('PUT', `${legsOf(journey)}/${id}`, { ...valid, mode: 'bus' });
    expect(byBus.body.legs).toMatchObject([{ id, mode: 'bus', via: [] }]);

    await putVia(byBus.body, { via: [point] });
    const longer = await send('PUT', `${legsOf(journey)}/${id}`, {
      ...valid,
      mode: 'bus',
      stationIds: ['t:1', 't:2', 't:1'],
    });
    expect(longer.body.legs).toMatchObject([{ id, via: [] }]);
  });

  test('a leg is from a timetable or by hand, never a mix of both', async () => {
    const { send, create } = setUp();
    const journey = await create();
    const address = `${legsOf(journey)}/${firstLeg(journey).id}`;
    const fromTrain = await send('PUT', `${address}/from-train`, train);
    expect(fromTrain.status).toBe(200);
    expect(fromTrain.body).toEqual(withLeg(journey, { ...found.trains[0]?.leg }));

    const provenance = { kind: 'scheduled', sourceId: 'feed' };
    const byHand = await send('PUT', address, { ...valid, provenance });
    expect(firstLeg(byHand.body).provenance).toEqual({ kind: 'manual', sourceId: 'manual' });

    expect(await send('PUT', `${address}/from-train`, { ...train, trainId: 'feed/2' })).toMatchObject({
      status: 404,
      body: { error: { field: 'trainId' } },
    });
  });

  test('accepts the stations of the journey that a newer list no longer has', async () => {
    const { journeys, send } = setUp();
    const gone = { id: 't:9', name: 'Gone', position: [2, 48] as LngLat, timeZone: 'Europe/Paris' };
    const { country: _, ...port } = dublinPort;
    const { country: __, ...parisRef } = paris;
    const journey = journeys.add({
      legs: [
        {
          mode: 'ferry',
          serviceName: 'Ulysses',
          serviceDate: '2026-05-01',
          calls: [{ station: gone }, { station: port }],
          provenance: { kind: 'manual', sourceId: 'manual' },
        },
      ],
    });
    const address = `${legsOf(journey)}/${firstLeg(journey).id}`;
    const changed = await send('PUT', address, { ...valid, mode: 'ferry', stationIds: ['t:9', 't:1'] });
    expect(firstLeg(changed.body).calls).toEqual([{ station: gone }, { station: parisRef }]);

    // A port is still no stop for a bus, and a station of another journey is not known.
    for (const stationIds of [
      ['t:9', 'port:2'],
      ['t:9', 't:8'],
    ]) {
      const refused = await send('PUT', address, { ...valid, mode: 'bus', stationIds });
      expect(refused).toMatchObject({ status: 400, body: { error: { field: 'stationIds' } } });
    }
  });

  test('puts the legs in another order', async () => {
    const { send, create, journeys } = setUp();
    const journey = await create();
    const { body: two } = await send('POST', legsOf(journey), bus);
    const [a, b] = idsOf(two);
    const address = `${legsOf(journey)}/order`;
    const ordered = await send('PUT', address, { legIds: [b, a] });
    expect(ordered.status).toBe(200);
    expect(ordered.body.legs).toEqual(two.legs.toReversed());

    for (const legIds of [undefined, 'a', [a, 1], [a, a]]) {
      expect(await send('PUT', address, { legIds })).toMatchObject({
        status: 400,
        body: { error: { field: 'legIds' } },
      });
    }
    for (const legIds of [[a], [a, 'unknown'], [a, b, 'unknown'], []]) {
      expect(await send('PUT', address, { legIds })).toMatchObject({ status: 409 });
    }
    expect(journeys.get(journey.id)).toEqual(ordered.body);
  });

  test('removes a leg, but not the only one', async () => {
    const { send, create, journeys } = setUp();
    const journey = await create();
    const { body: two } = await send('POST', legsOf(journey), bus);
    const [a, b] = idsOf(two);
    const removed = await send('DELETE', `${legsOf(journey)}/${a}`);
    expect(removed.status).toBe(200);
    expect(idsOf(removed.body)).toEqual([b]);
    expect(await send('DELETE', `${legsOf(journey)}/${a}`)).toMatchObject({ status: 404 });
    expect(await send('DELETE', `${legsOf(journey)}/${b}`)).toMatchObject({ status: 409 });
    expect(journeys.get(journey.id)).toEqual(removed.body);
  });

  test('says when there is no such journey or leg', async () => {
    const { send, create, journeys } = setUp();
    const [journey, other] = [await create(), await create()];
    const legOfAnother = `${legsOf(journey)}/${firstLeg(other).id}`;
    for (const [method, address, body] of [
      ['POST', '/api/journeys/none/legs', bus],
      ['POST', '/api/journeys/none/legs/from-train', train],
      ['PUT', '/api/journeys/none/legs/order', { legIds: idsOf(journey) }],
      ['PUT', legOfAnother, bus],
      ['PUT', `${legOfAnother}/from-train`, train],
      ['DELETE', legOfAnother, undefined],
    ] as const) {
      expect(await send(method, address, body)).toMatchObject({ status: 404, body: { error: { code: 'not-found' } } });
    }
    expect(journeys.list()).toEqual([other, journey]);
  });
});

test('sorts the journeys by date, or by when they were added', async () => {
  const { app, send } = setUp();
  const add = async (serviceDate: string) =>
    (await send('POST', '/api/journeys', { ...valid, serviceDate })).body as SavedJourney;
  const [late, early] = [await add('2026-05-02'), await add('2026-05-01')];
  const listed = async (query: string) => (await app.request(`/api/journeys${query}`)).json();
  expect(await listed('')).toEqual({ journeys: [late, early] });
  expect(await listed('?sort=date')).toEqual({ journeys: [late, early] });
  expect(await listed('?sort=added')).toEqual({ journeys: [early, late] });
  expect(await listed('?sort=name')).toMatchObject({ error: { code: 'invalid-request', field: 'sort' } });
});

describe('the options of the video', () => {
  const videoOf = ({ id }: SavedJourney) => `/api/journeys/${id}/video`;
  const from = { name: 'Paris', stationId: 't:1' };
  const to = { name: 'Marseille', stationId: 't:2' };
  const all: Required<VideoOptions> = {
    from,
    to,
    look: 'a-look-of-tomorrow',
    routeColour: 'sky-blue',
    length: 'short',
    hiddenTexts: ['made-with', 'date'],
    size: '1920x1080',
    fps: 30,
  };

  test('are replaced as a whole, and come with the journey', async () => {
    const { app, send, create } = setUp();
    const journey = await create();
    const saved = await send('PUT', videoOf(journey), { ...all, from: { ...from, name: ' Paris ' } });
    expect(saved).toEqual({ status: 200, body: { ...journey, video: all } });
    expect(await (await app.request(`/api/journeys/${journey.id}`)).json()).toEqual(saved.body);
    expect((await send('PUT', videoOf(journey), { look: 'night' })).body.video).toEqual({ look: 'night' });
  });

  test.each([
    ['from', { ...from, name: '  ' }],
    ['from', { ...from, name: 'x'.repeat(61) }],
    ['from', { name: 'Paris' }],
    ['from', { ...from, stationId: 'x'.repeat(201) }],
    ['from', { ...from, note: 'x' }],
    ['to', 'Marseille'],
    ['to', null],
    ['look', 'x'.repeat(41)],
    ['look', 'Not an id'],
    ['look', 1],
    ['routeColour', '#ffffff'],
    ['length', 'endless'],
    ['hiddenTexts', 'date'],
    ['hiddenTexts', ['date', 'date']],
    ['hiddenTexts', ['credit']],
    ['size', '7680x4320'],
    ['fps', '30'],
    ['fps', 25],
    ['constructor', 'x'],
    ['unknown', true],
  ])('are refused with a wrong %s: %j', async (field, value) => {
    const { journeys, send, create } = setUp();
    const journey = await create();
    expect(await send('PUT', videoOf(journey), { look: 'night', [field]: value })).toMatchObject({
      status: 400,
      body: { error: { code: 'invalid-request', field } },
    });
    expect(journeys.get(journey.id)).toEqual(journey);
  });

  test('stay when legs are added, changed, moved and removed, but a name only as long as its station', async () => {
    const { send, putVia, create } = setUp();
    const journey = await create();
    const legs = `/api/journeys/${journey.id}/legs`;
    const { from: _, to: __, ...others } = all;
    const save = async () => expect((await send('PUT', videoOf(journey), all)).body.video).toEqual(all);
    const back = { ...valid, serviceName: 'Back', stationIds: ['t:2', 't:1'] };

    await save();
    expect(((await (await putVia(journey, { via: [point] })).json()) as SavedJourney).video).toEqual(all);
    const first = `${legs}/${firstLeg(journey).id}`;
    expect((await send('PUT', first, { ...valid, serviceName: 'Other train' })).body.video).toEqual(all);
    const train = { date: '2026-05-01', from: 't:1', to: 't:2', trainId: 'feed/1' };
    expect((await send('PUT', `${first}/from-train`, train)).body.video).toEqual(all);

    // Now ends in Paris. A page that still shows the old end cannot bring its name back.
    const added = (await send('POST', legs, back)).body;
    expect(added.video).toEqual({ ...others, from });
    expect((await send('PUT', videoOf(journey), all)).body.video).toEqual({ ...others, from });

    // Starts and ends in Marseille, then again in Paris: the names are not remembered.
    const [a, b] = added.legs.map(({ id }) => id);
    await send('PUT', `${legs}/${b}`, { ...back, stationIds: ['t:2', 't:1', 't:2'] });
    await save();
    expect((await send('PUT', `${legs}/order`, { legIds: [b, a] })).body.video).toEqual({ ...others, to });
    expect((await send('PUT', `${legs}/order`, { legIds: [a, b] })).body.video).toEqual({ ...others, to });

    await save();
    expect((await send('DELETE', `${legs}/${a}`)).body.video).toEqual({ ...others, to });
    expect((await send('PUT', `${legs}/${b}`, back)).body.video).toEqual(others);
  });
});

describe('the sketch of a route', () => {
  const line: LngLat[] = [paris.position, marseille.position];
  /** A path finder that answers when told to, with the distance given. */
  function slowFinder() {
    const answers: ((distance: number) => void)[] = [];
    const find = () =>
      new Promise<Path>((resolve) => answers.push((distance) => resolve({ line, distance, passes: [0, 1] })));
    return { answers, load: async () => ({ ...finder, find }) };
  }
  const distanceOf = (journey: SavedJourney | undefined) => journey && firstLeg(journey).sketch?.distance;

  test('is saved once the route was found, and changes nothing else', async () => {
    const { app, send, create, journeys } = setUp();
    const [journey, other] = [await create(), await create()];
    await send('PUT', `/api/journeys/${journey.id}/video`, { look: 'night' });
    await app.request(`${legAddress(journey)}/path`);
    const sketch = { madeFor: expect.any(String), line, distance: 750_000 };
    expect(journeys.list('added')).toEqual([other, { ...withLeg(journey, { sketch }), video: { look: 'night' } }]);
  });

  test('says when the line is indicative', async () => {
    const { app, post, journeys } = setUp();
    const journey = (await (await post({ ...valid, mode: 'bus' })).json()) as SavedJourney;
    await app.request(`${legAddress(journey)}/path`);
    expect(journeys.get(journey.id)).toMatchObject({ legs: [{ sketch: { isIndicative: true } }] });
  });

  test('is never taken from a request', async () => {
    const { send, create } = setUp();
    const sketch = { madeFor: 'x', line, distance: 1 };
    const journey = await create();
    expect(firstLeg((await send('POST', '/api/journeys', { ...valid, sketch })).body)).not.toHaveProperty('sketch');
    expect(firstLeg((await send('PUT', legAddress(journey), { ...valid, sketch })).body)).not.toHaveProperty('sketch');
  });

  test('stays when the leg goes the same way, and is removed when it does not', async () => {
    const { app, send, putVia, create } = setUp();
    const journey = await create();
    const find = () => app.request(`${legAddress(journey)}/path`);
    await find();
    const renamed = (await send('PUT', legAddress(journey), { ...valid, serviceName: 'TER 1' })).body;
    expect(distanceOf(renamed)).toBe(750_000);
    expect(distanceOf((await (await putVia(journey, { via: [point] })).json()) as SavedJourney)).toBeUndefined();
    await find();
    expect(distanceOf((await send('PUT', legAddress(journey), { ...valid, mode: 'bus' })).body)).toBeUndefined();
  });

  test('of a route that arrives after the leg was changed is not saved', async () => {
    const { answers, load } = slowFinder();
    const { app, putVia, create, journeys } = setUp(undefined, load);
    const journey = await create();
    const find = () => app.request(`${legAddress(journey)}/path`);
    const saved = () => distanceOf(journeys.get(journey.id));

    const before = find();
    await vi.waitFor(() => expect(answers).toHaveLength(1));
    await putVia(journey, { via: [point] });
    const after = find();
    await vi.waitFor(() => expect(answers).toHaveLength(2));

    // The newer route is found first. The older one must neither replace nor remove it.
    answers[1]?.(2000);
    await after;
    expect(saved()).toBe(2000);
    answers[0]?.(1000);
    expect(((await (await before).json()) as Path).distance).toBe(1000);
    expect(saved()).toBe(2000);

    // The same for a leg that is gone.
    const last = find();
    await vi.waitFor(() => expect(answers).toHaveLength(3));
    journeys.remove(journey.id);
    answers[2]?.(3000);
    expect((await last).status).toBe(200);
    expect(journeys.list()).toEqual([]);
  });

  test('that cannot be saved does not hide the route', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { app, create, journeys } = setUp();
    const journey = await create();
    vi.spyOn(journeys, 'change').mockImplementation(() => {
      throw new Error('database is locked');
    });
    const response = await app.request(`${legAddress(journey)}/path`);
    expect(await response.json()).toEqual(path);
    expect(log).toHaveBeenCalled();
  });
});

describe('file of journeys', () => {
  test('saves all journeys, and adds back those that are missing', async () => {
    const { app, create, send } = setUp();
    const kept = await create();
    const lost = await create();
    const response = await app.request('/api/journeys-file');
    const file = await response.json();
    expect(file).toEqual({ format: 'voyage-eye-journeys', version: 1, journeys: [kept, lost] });

    await app.request(`/api/journeys/${lost.id}`, { method: 'DELETE' });
    expect(await send('POST', '/api/journeys-file', file)).toEqual({
      status: 200,
      body: { added: 1, alreadyThere: 1 },
    });
    expect(await (await app.request('/api/journeys-file')).json()).toEqual(file);
  });

  test('one wrong journey adds none, and is named', async () => {
    const { create, journeys, send } = setUp();
    const good = await create();
    journeys.remove(good.id);
    const bad = { ...good, id: good.id.replace(/^./, 'x') };
    const file = { format: 'voyage-eye-journeys', version: 1, journeys: [good, bad] };
    expect(await send('POST', '/api/journeys-file', file)).toMatchObject({
      status: 400,
      body: { error: { code: 'invalid-request', field: 'id', journey: 2 } },
    });
    expect(journeys.list()).toEqual([]);
  });

  test('can be larger than other requests, but has a limit', async () => {
    const { post } = setUp();
    const send = (bytes: number) =>
      post(
        `${' '.repeat(bytes)}{"format":"voyage-eye-journeys","version":1,"journeys":[]}`,
        undefined,
        '/api/journeys-file',
      );
    expect((await send(1024 * 1024)).status).toBe(200);
    expect((await send(20 * 1024 * 1024)).status).toBe(400);
  });

  test('is refused from a form of another website', async () => {
    const { post } = setUp();
    expect((await post('{}', 'text/plain', '/api/journeys-file')).status).toBe(400);
  });
});
