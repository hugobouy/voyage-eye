import type { FoundTrain, Station, TrainQuery, TrainSearchResult } from '../core/api.ts';
import { distance } from '../core/distance.ts';
import type { Call, StationRef } from '../core/journey.ts';
import type { Timetable, TimetableCall, TimetableSource, TimetableStop, TimetableTrain } from '../core/timetable.ts';
import { InvalidRequestError, toStationRef } from './new-journey.ts';
import type { StationDirectory } from './station-directory.ts';

export interface TrainSearch {
  search(query: TrainQuery): Promise<TrainSearchResult>;
}

/**
 * Metres. The station list often has several entries for one place, such as the main line and suburban parts of
 * Paris Gare de Lyon, or both sides of a border station. Any of them finds the trains of the others.
 * Not more: Paris Nord and Paris Est are 451 m apart.
 */
const SAME_PLACE = 400;

export function createTrainSearch(sources: TimetableSource[], stations: StationDirectory): TrainSearch {
  // Stops stay the same objects as long as their timetable is kept in memory.
  const matches = new WeakMap<TimetableStop, StationRef>();

  /** A stop that is not in the station list keeps the name and position the timetable gives. */
  async function stationOf(stop: TimetableStop): Promise<StationRef> {
    const known = matches.get(stop);
    if (known) return known;
    const found = await stations.match(stop);
    const { name, position } = stop;
    const station = found
      ? toStationRef(found)
      : { id: `stop:${stop.uic ?? name}`, name, position, timeZone: await stations.timeZoneAt(position) };
    matches.set(stop, station);
    return station;
  }

  async function findStation(id: string, field: string): Promise<Station> {
    const station = await stations.find(id, 'rail');
    if (!station) throw new InvalidRequestError(`${field} is an unknown station`, field);
    return station;
  }

  async function searchOne(source: TimetableSource, { trains, snapshotDate, credits }: Timetable, query: Query) {
    const { credit, shortCredit } = credits ?? source;
    const { date, from, to } = query;
    const isAt = new Map<TimetableStop, { from: boolean; to: boolean }>();
    for (const { stop } of trains.flatMap(({ calls }) => calls)) {
      if (isAt.has(stop)) continue;
      const station = await stationOf(stop);
      isAt.set(stop, { from: isSamePlace(station, from), to: isSamePlace(station, to) });
    }

    const found: FoundTrain[] = [];
    for (const train of trains) {
      const calls = cut(
        train,
        (stop) => isAt.get(stop)?.from ?? false,
        (stop) => isAt.get(stop)?.to ?? false,
      );
      const departure = calls?.[0]?.departure;
      if (!calls || departure === undefined || localDate(departure, from.timeZone) !== date) continue;
      found.push({
        id: train.id,
        leg: {
          mode: 'rail',
          ...(train.operator && { operator: train.operator }),
          serviceName: train.serviceName,
          serviceDate: date,
          calls: await Promise.all(calls.map(async (call) => toCall(call, await stationOf(call.stop)))),
          provenance: {
            kind: 'scheduled',
            sourceId: source.id,
            snapshotDate,
            credit,
            ...(shortCredit && { shortCredit }),
          },
        },
      });
    }
    return found;
  }

  return {
    async search({ date, from, to }) {
      const query = { date, from: await findStation(from, 'from'), to: await findStation(to, 'to') };
      const results = await Promise.all(
        sources.map(async (source) => {
          const timetable = await source.load(date);
          return {
            source,
            credit: (timetable?.credits ?? source).credit,
            snapshotDate: timetable?.snapshotDate,
            trains: timetable ? await searchOne(source, timetable, query) : [],
          };
        }),
      );
      const departure = ({ leg }: FoundTrain) => Date.parse(leg.calls[0]?.departure ?? '');
      return {
        trains: withoutUnnumbered(withoutRepeats(results.flatMap(({ trains }) => trains))).sort(
          (a, b) => departure(a) - departure(b),
        ),
        timetables: results.map(({ source, credit, snapshotDate }) => ({
          name: source.name,
          credit,
          ...(snapshotDate && { snapshotDate }),
        })),
      };
    },
  };
}

interface Query {
  date: string;
  from: Station;
  to: Station;
}

function isSamePlace(a: StationRef, b: StationRef): boolean {
  return a.id === b.id || distance(a.position, b.position) <= SAME_PLACE;
}

/**
 * The part of the run between two stations, or undefined when the train does not serve them in this order. A train
 * that passes twice at a station is taken the last time before it arrives.
 */
function cut(
  { calls }: TimetableTrain,
  isFrom: (stop: TimetableStop) => boolean,
  isTo: (stop: TimetableStop) => boolean,
): TimetableCall[] | undefined {
  const first = calls.findIndex((call) => call.canBoard && isFrom(call.stop));
  if (first === -1) return undefined;
  const last = calls.findIndex((call, i) => i > first && call.canAlight && isTo(call.stop));
  if (last === -1) return undefined;
  const boarding = calls.findLastIndex((call, i) => i < last && call.canBoard && isFrom(call.stop));
  return calls.slice(boarding, last + 1);
}

/**
 * A timetable can list a train once more for a part of its run, or list each part of a train that splits. Two timetables
 * can also share a train. The same name and stations, leaving and arriving at the same times, mean the same train. In
 * between, times can differ by a minute.
 */
function withoutRepeats(trains: FoundTrain[]): FoundTrain[] {
  const seen = new Set<string>();
  return trains.filter(({ leg: { serviceName, calls } }) => {
    const stations = calls.map(({ station }) => station.id);
    const key = JSON.stringify([serviceName, calls[0]?.departure, calls.at(-1)?.arrival, stations]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Trenitalia's trains in France are in two timetables, and one of them has no train numbers. A train without a number
 * is left out when the same operator has one with a number that leaves and arrives at the same stations and minutes.
 * Stops in between are not compared: one of the timetables also lists stops where nobody gets on or off.
 */
function withoutUnnumbered(trains: FoundTrain[]): FoundTrain[] {
  const hasNumber = ({ leg }: FoundTrain) => /\d/.test(leg.serviceName);
  const keyOf = ({ leg: { operator, calls } }: FoundTrain) => {
    const [first, last] = [calls[0], calls.at(-1)];
    const minutes = [first?.departure, last?.arrival].map((time) => time?.slice(0, 'YYYY-MM-DDThh:mm'.length));
    return JSON.stringify([operator, first?.station.id, last?.station.id, ...minutes]);
  };
  const numbered = new Set(trains.filter(hasNumber).map(keyOf));
  return trains.filter((train) => hasNumber(train) || !train.leg.operator || !numbered.has(keyOf(train)));
}

function toCall({ arrival, departure }: TimetableCall, station: StationRef): Call {
  return {
    station,
    ...(arrival !== undefined && { arrival: isoTime(arrival, station.timeZone) }),
    ...(departure !== undefined && { departure: isoTime(departure, station.timeZone) }),
  };
}

function zoned(time: number, timeZone: string): Temporal.ZonedDateTime {
  return Temporal.Instant.fromEpochMilliseconds(time).toZonedDateTimeISO(timeZone);
}

function localDate(time: number, timeZone: string): string {
  return zoned(time, timeZone).toPlainDate().toString();
}

/** For example "2026-12-17T10:00:00+00:00", in local time. */
function isoTime(time: number, timeZone: string): string {
  return zoned(time, timeZone).toString({ timeZoneName: 'never' });
}
