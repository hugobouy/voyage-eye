import { expect, test } from 'vitest';
import type { SavedJourney, SavedLeg } from '../core/api.ts';
import type { Leg } from '../core/journey.ts';
import type { Path } from '../core/path.ts';
import { openJourneyStore } from './journey-store.ts';
import { parseJourneysFile, toJourneysFile } from './journeys-file.ts';
import { addLeg, setVia } from './legs.ts';
import { InvalidRequestError } from './new-journey.ts';
import { setSketch, sketchOf } from './sketch.ts';

const paris = { id: 'trainline:1', name: 'Paris Gare de Lyon', position: [2.37, 48.84], timeZone: 'Europe/Paris' };
const london = { id: 'stop:7015400', name: 'London St Pancras', position: [-0.12, 51.53], timeZone: 'Europe/London' };
const port = { id: 'port:Q1', name: 'Holyhead Port', position: [-4.62, 53.31], timeZone: 'Europe/London' };
const calls = (...stations: object[]) => stations.map((station) => ({ station })) as Leg['calls'];

const train: Leg = {
  mode: 'rail',
  operator: 'Eurostar',
  serviceName: 'Eurostar 9018',
  serviceDate: '2026-12-17',
  calls: [
    { ...calls(paris)[0], departure: '2026-12-17T10:00:00+01:00' },
    { ...calls(london)[0], arrival: '2026-12-17T11:30:00+00:00' },
  ] as Leg['calls'],
  provenance: {
    kind: 'scheduled',
    sourceId: 'eurostar',
    snapshotDate: '2026-12-16',
    credit: 'Eurostar, https://example.org',
    shortCredit: 'Eurostar',
  },
};
const ferry: Leg = {
  mode: 'ferry',
  serviceName: '<b>Ulysses</b>\t"2"',
  serviceDate: '2026-12-18',
  calls: calls(port, london),
  provenance: { kind: 'manual', sourceId: 'manual' },
};
const path: Path = {
  line: [
    [2.37, 48.84],
    [1, 50],
    [-0.12, 51.53],
  ],
  distance: 492_000.5,
  passes: [0, 2],
};

/** One journey of each kind the app can save, the second as it was before phase 4. */
function filledStore() {
  const store = openJourneyStore(':memory:');
  const { id } = store.add({ legs: [train] });
  store.change(id, (legs) => addLeg(legs, ferry));
  const change = (work: (legs: SavedLeg[], legId: string) => SavedLeg[] | undefined) =>
    store.change(id, (legs) => work(legs, legs[0]?.id ?? ''));
  const course = { mode: 'rail' as const, stationIds: [paris.id, london.id] };
  change((legs, legId) => setVia(legs, legId, { via: [{ position: [1.85, 50.95], afterCall: 0 }], course }));
  change((legs, legId) => setSketch(legs, legId, sketchOf(legs[0] as SavedLeg, path)));
  change((legs) => setSketch(legs, legs[1]?.id ?? '', sketchOf(legs[1] as SavedLeg, { ...path, isIndicative: true })));
  store.setVideo(id, {
    from: { name: 'Paris!', stationId: paris.id },
    look: 'night',
    routeColour: 'coral',
    length: 'long',
    hiddenTexts: ['date', 'made-with'],
    size: '1920x1080',
    fps: 30,
  });
  store.add({ legs: [ferry] });
  // Dated before the others, so that the two ways to sort differ.
  store.add({ legs: [{ ...ferry, mode: 'bus', serviceDate: '2026-01-02', calls: calls(paris, london) }] });
  return store;
}

const asText = (value: unknown) => JSON.parse(JSON.stringify(value));

test('all that the app saves comes back exactly, in the same order', () => {
  const store = filledStore();
  const saved = store.list('added');
  expect(saved[2]?.legs.every(({ sketch }) => sketch)).toBe(true);
  const other = openJourneyStore(':memory:');
  expect(other.addSaved(parseJourneysFile(asText(toJourneysFile(saved))))).toBe(3);
  expect(other.list('added')).toEqual(saved);
  expect(other.list('date')).toEqual(store.list('date'));
});

test('a journey already there is neither changed nor added twice', () => {
  const store = filledStore();
  const journeys = parseJourneysFile(asText(toJourneysFile(store.list('added'))));
  const [first, second] = journeys as [SavedJourney, SavedJourney];
  store.setVideo(first.id, { look: 'paper' });
  store.remove(second.id);
  const before = store.get(first.id);
  expect(store.addSaved(journeys)).toBe(1);
  expect(store.get(first.id)).toEqual(before);
  expect(store.get(second.id)).toEqual(second);
  expect(store.list()).toHaveLength(3);
});

test('when one cannot be saved, none is', () => {
  const store = openJourneyStore(':memory:');
  const [first] = filledStore().list();
  expect(() => store.addSaved([first as SavedJourney, { id: 'empty', legs: [] }])).toThrow(RangeError);
  expect(store.list()).toEqual([]);
});

test('only known fields are copied from a file', () => {
  const file = asText(toJourneysFile(filledStore().list('added')));
  const expected = parseJourneysFile(file);
  // As in a file, where "__proto__" is a field like any other.
  const text = JSON.stringify(file).replaceAll('{"', '{"__proto__":{"isAdmin":true},"unknown":1,"');
  const withMore = JSON.parse(text);
  // Unknown options of a video are refused, not left out: see parseVideoOptions.
  for (const [i, journey] of withMore.journeys.entries()) journey.video = file.journeys[i].video;
  const parsed = parseJourneysFile(withMore);
  expect(JSON.stringify(parsed)).toBe(JSON.stringify(expected));
  expect(Object.getPrototypeOf(parsed[0])).toBe(Object.prototype);
});

test('a sketch of another route is left out', () => {
  const file = asText(toJourneysFile(filledStore().list('added')));
  file.journeys[0].legs[0].calls[0].station.position = [2.4, 48.8];
  expect(parseJourneysFile(file)[0]?.legs.map(({ sketch }) => sketch !== undefined)).toEqual([false, true]);
});

/** Changes the first journey of the file, whose first leg is a train and whose second is a ferry. */
type Change = (journey: Json, train: Json, ferry: Json, file: Json) => void;
// biome-ignore lint/suspicious/noExplicitAny: it is damaged on purpose, in ways the real types do not allow
type Json = any;

const wrong: [string, string | undefined, Change][] = [
  ['an id that is not ours', 'id', (journey) => (journey.id = '../../etc/passwd')],
  ['the same journey twice', 'id', (journey, _t, _f, file) => file.journeys.splice(0, 0, journey)],
  ['the same leg twice', 'id', (_, train, ferry) => (ferry.id = train.id)],
  ['no legs', 'legs', (journey) => (journey.legs = [])],
  ['too many legs', 'legs', (journey, train) => (journey.legs = Array(21).fill(train))],
  ['a leg that is nothing', undefined, (journey) => (journey.legs[0] = null)],
  ['an unknown mode', 'mode', (_, train) => (train.mode = 'constructor')],
  ['no mode', 'mode', (_, train) => delete train.mode],
  ['a day that does not exist', 'serviceDate', (_, train) => (train.serviceDate = '2026-02-30')],
  ['no name', 'serviceName', (_, train) => (train.serviceName = ' ')],
  ['a very long name', 'serviceName', (_, train) => (train.serviceName = 'x'.repeat(201))],
  ['an operator that is not a text', 'operator', (_, train) => (train.operator = { toString: 1 })],
  ['a single stop', 'calls', (_, train) => train.calls.pop()],
  ['too many stops', 'calls', (_, train) => (train.calls = Array(201).fill(train.calls[0]))],
  ['a stop that is not on Earth', 'station', (_, train) => (train.calls[0].station.position = [2, 91])],
  ['a position that is a text', 'station', (_, train) => (train.calls[0].station.position = ['2', '48'])],
  ['an unknown time zone', 'station', (_, train) => (train.calls[0].station.timeZone = 'Europe/Nowhere')],
  ['an offset as time zone', 'station', (_, train) => (train.calls[0].station.timeZone = '+01:00')],
  ['a time that does not exist', 'departure', (_, train) => (train.calls[0].departure = '2026-12-17T25:00:00+01:00')],
  ['a time without offset', 'arrival', (_, train) => (train.calls[1].arrival = '2026-12-17T11:30:00')],
  ['a train that is said to have run', 'provenance', (_, train) => (train.provenance.kind = 'observed')],
  ['a timetable without credit', 'provenance', (_, train) => delete train.provenance.credit],
  ['a timetable without date', 'provenance', (_, train) => delete train.provenance.snapshotDate],
  ['a timetable called manual', 'provenance', (_, train) => (train.provenance.sourceId = 'manual')],
  ['a manual leg with a credit', 'provenance', (_, _t, ferry) => (ferry.provenance.credit = 'SNCF')],
  ['a via point after the last stop', 'via', (_, train) => (train.via[0].afterCall = 1)],
  ['no list of via points', 'via', (_, train) => delete train.via],
  ['a sketch with too many points', 'sketch', (_, train) => (train.sketch.line = Array(61).fill([0, 0]))],
  ['a negative distance', 'sketch', (_, train) => (train.sketch.distance = -1)],
  ['an unknown option of the video', 'video', (journey) => (journey.video.script = 'x')],
  ['a look that is not an id', 'video', (journey) => (journey.video.look = 'url(x)')],
];

test.each(wrong)('refuses %s', (_, field, change) => {
  const file = asText(toJourneysFile(filledStore().list('added')));
  const [first] = file.journeys;
  // Not the first of the file, to check which one is named.
  file.journeys.reverse();
  change(first, first.legs[0], first.legs[1], file);
  expect(errorOf(file)).toMatchObject({ field, journey: field === 'id' && file.journeys.length === 4 ? 4 : 3 });
});

test('refuses what is not a file of journeys, and a file of a newer version', () => {
  const file = toJourneysFile([]);
  expect(parseJourneysFile(file)).toEqual([]);
  expect(errorOf([])).toMatchObject({ field: undefined });
  expect(errorOf({})).toMatchObject({ field: 'format' });
  expect(errorOf({ ...file, format: 'other' })).toMatchObject({ field: 'format' });
  expect(errorOf({ ...file, version: '1' })).toMatchObject({ field: 'format' });
  expect(errorOf({ ...file, journeys: {} })).toMatchObject({ field: 'format' });
  // Even if its journeys look different.
  expect(errorOf({ ...file, version: 2, journeys: {} })).toMatchObject({ field: 'version' });
});

function errorOf(file: unknown): unknown {
  try {
    parseJourneysFile(file);
  } catch (error) {
    expect(error).toBeInstanceOf(InvalidRequestError);
    return error;
  }
  throw new Error('Nothing was refused');
}
