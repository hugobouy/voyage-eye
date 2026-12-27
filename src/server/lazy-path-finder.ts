import type { LngLat } from '../core/journey.ts';
import type { PathFinder } from '../core/path.ts';
import type { RailPathFinder } from '../modes/rail/path-finder.ts';

export class RailNetworkUnavailableError extends Error {}

export interface LazyRailPathFinder extends PathFinder {
  /** False where no route can be found, because our data has no railway nearby. */
  hasTrackNear(position: LngLat): Promise<boolean>;
}

/**
 * Loads the path finder once, on first use, because the rail network takes about 1.4 GB of memory. Requests that
 * arrive meanwhile wait for the same load. A failure is logged, and the next request tries again.
 */
export function createLazyPathFinder(load: () => Promise<RailPathFinder>): LazyRailPathFinder {
  let loading: Promise<RailPathFinder> | undefined;

  async function prepare() {
    try {
      return await load();
    } catch (error) {
      loading = undefined;
      console.error('The rail network could not be loaded:', error);
      throw new RailNetworkUnavailableError('The rail network could not be loaded');
    }
  }

  function ready() {
    loading ??= prepare();
    return loading;
  }

  return {
    find: async (calls, options) => (await ready()).find(calls, options),
    hasTrackNear: async (position) => (await ready()).hasTrackNear(position),
  };
}
