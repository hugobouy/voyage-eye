import type { Station } from '../core/api.ts';
import { distance } from '../core/distance.ts';
import type { LngLat } from '../core/journey.ts';
import type { ListedStation } from '../core/station-list.ts';
import type { TimetableStop } from '../core/timetable.ts';
import { createStationSearch } from './station-search.ts';

/** Metres. For stops without a code: some timetables place a stop almost 1 km from its station. */
const MATCH_RADIUS = 1500;

export interface StationDirectory {
  search(query: string): Promise<Station[]>;
  find(id: string): Promise<Station | undefined>;
  /** The station of a timetable stop, by its code, or by its position when it has none. */
  match(stop: TimetableStop): Promise<Station | undefined>;
  /** The time zone of the nearest station, however far, for a stop that is not in the list. */
  timeZoneAt(position: LngLat): Promise<string>;
  /** Starts loading without waiting for it. A failure is logged, and the next request tries again. */
  preload(): void;
}

export class StationsUnavailableError extends Error {}

/** Loads the list once, on first use. Requests that arrive meanwhile wait for the same load. */
export function createStationDirectory(load: () => Promise<ListedStation[]>): StationDirectory {
  let loading: ReturnType<typeof prepare> | undefined;

  async function prepare() {
    try {
      const list = await load();
      return {
        search: createStationSearch(list),
        byId: new Map(list.map(({ station }) => [station.id, station])),
        // The main codes come last, because they win over the other ones.
        byUic: new Map(
          [
            ...list.map(({ station, otherUic }) => [otherUic, station] as const),
            ...list.map(({ station, uic }) => [uic, station] as const),
          ].filter(([code]) => code !== undefined),
        ),
        stations: list.map(({ station }) => station),
      };
    } catch (error) {
      loading = undefined;
      console.error('The station list could not be loaded:', error);
      throw new StationsUnavailableError('The station list could not be loaded');
    }
  }

  function ready() {
    loading ??= prepare();
    return loading;
  }

  return {
    search: async (query) => (await ready()).search(query),
    find: async (id) => (await ready()).byId.get(id),
    async match(stop) {
      const { byUic, stations } = await ready();
      return stop.uic ? byUic.get(stop.uic) : nearest(stop.position, stations, MATCH_RADIUS);
    },
    timeZoneAt: async (position) => nearest(position, (await ready()).stations)?.timeZone ?? 'UTC',
    preload: () => void ready().catch(() => {}),
  };
}

function nearest(position: LngLat, stations: Station[], radius = Number.POSITIVE_INFINITY): Station | undefined {
  let best: { station: Station; metres: number } | undefined;
  for (const station of stations) {
    const metres = distance(position, station.position);
    if (metres <= radius && metres < (best?.metres ?? Number.POSITIVE_INFINITY)) best = { station, metres };
  }
  return best?.station;
}
