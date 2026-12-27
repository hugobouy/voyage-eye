import type { PathFinder } from '../core/path.ts';

export class RailNetworkUnavailableError extends Error {}

/**
 * Loads the path finder once, on first use, because the rail network takes about 1 GB of memory. Requests that
 * arrive meanwhile wait for the same load. A failure is logged, and the next request tries again.
 */
export function createLazyPathFinder(load: () => Promise<PathFinder>): PathFinder {
  let loading: Promise<PathFinder> | undefined;

  async function prepare() {
    try {
      return await load();
    } catch (error) {
      loading = undefined;
      console.error('The rail network could not be loaded:', error);
      throw new RailNetworkUnavailableError('The rail network could not be loaded');
    }
  }

  return {
    async find(calls, options) {
      loading ??= prepare();
      return (await loading).find(calls, options);
    },
  };
}
