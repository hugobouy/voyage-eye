import type { Station } from '../core/api.ts';
import type { ListedStation } from '../core/station-list.ts';
import { createStationSearch } from './station-search.ts';

export interface StationDirectory {
  search(query: string): Promise<Station[]>;
  find(id: string): Promise<Station | undefined>;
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
    preload: () => void ready().catch(() => {}),
  };
}
