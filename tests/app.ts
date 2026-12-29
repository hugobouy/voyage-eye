import { mkdtemp, readFile, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from '@hono/node-server';
import { build, createServer } from 'vite';
import { indicativePathFinder } from '../src/modes/indicative/path-finder.ts';
import { hasRailNetwork, loadRailPathFinder } from '../src/modes/rail/load.ts';
import { RAIL_REGIONS } from '../src/modes/rail/regions.ts';
import { createGtfsSources } from '../src/providers/gtfs/source.ts';
import { MISSING_TIMETABLES } from '../src/providers/missing.ts';
import { createNetexSources } from '../src/providers/netex/source.ts';
import { ports } from '../src/providers/ports/ports.ts';
import { parseStations } from '../src/providers/trainline/parse.ts';
import { createApp } from '../src/server/app.ts';
import { createCoverage } from '../src/server/coverage.ts';
import { openJourneyStore } from '../src/server/journey-store.ts';
import { createLazyPathFinder } from '../src/server/lazy-path-finder.ts';
import { readPage, withPage } from '../src/server/page.ts';
import { createStationDirectory } from '../src/server/station-directory.ts';
import { createTrainSearch } from '../src/server/train-search.ts';

const FIXTURES = join(import.meta.dirname, 'fixtures');
const WAYS = join(FIXTURES, 'ways.opl');
const WEB = join(import.meta.dirname, '../src/web');

/**
 * Starts the real API and page, like `npm run dev` but with fixtures. The ports are free ones, so it never meets an
 * app that is already running. Journeys are kept in memory, and nothing here knows the data folder.
 * With `isBuilt`, it is the finished page from the same server as the API, like `npm start`.
 */
export async function startApp({ isBuilt = false } = {}) {
  const stations = createStationDirectory(
    async () => parseStations(await readFile(join(FIXTURES, 'stations.csv'), 'utf8')),
    ports,
  );
  const journeys = openJourneyStore(':memory:');
  const paths = {
    rail: createLazyPathFinder(() => loadRailPathFinder(WAYS)),
    ferry: indicativePathFinder,
    bus: indicativePathFinder,
  };
  const trains = createTrainSearch([], stations);
  // The real timetables, as on a computer without any copy.
  const coverage = createCoverage(
    [...createGtfsSources([]), ...createNetexSources([])],
    MISSING_TIMETABLES,
    RAIL_REGIONS,
    () => hasRailNetwork(WAYS),
  );
  const app = createApp({ stations, journeys, paths, trains, coverage });

  const fetch = isBuilt ? withPage(await buildPage(), app.fetch) : app.fetch;
  const api = serve({ fetch, hostname: '127.0.0.1', port: 0 });
  await new Promise((resolve) => api.once('listening', resolve));
  const apiUrl = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;

  async function close() {
    await new Promise((resolve) => api.close(resolve));
    journeys.close();
  }
  if (isBuilt) return { url: `${apiUrl}/`, close };

  const page = await createServer({
    configFile: join(WEB, 'vite.config.ts'),
    root: WEB,
    // Not the one of `npm run dev`, which may be running from the same folder. One for each worker of Playwright.
    cacheDir: join(import.meta.dirname, `../node_modules/.cache/vite-tests-${process.env.TEST_PARALLEL_INDEX ?? 0}`),
    logLevel: 'warn',
    server: {
      port: 0,
      proxy: { '/api/': apiUrl },
      // Editing a file must not reload the page in the middle of the test.
      watch: null,
    },
  });
  await page.listen();

  const url = page.resolvedUrls?.local[0];
  if (!url) throw new Error('The page has no address');

  return {
    url,
    async close() {
      await page.close();
      await close();
    },
  };
}

/** In a folder of its own: "dist" may belong to an app that is being started. */
async function buildPage() {
  const folder = await mkdtemp(join(tmpdir(), 'voyage-eye-page-'));
  try {
    await build({
      configFile: join(WEB, 'vite.config.ts'),
      root: WEB,
      logLevel: 'error',
      build: { outDir: folder, emptyOutDir: true },
    });
    return readPage(folder);
  } finally {
    await rm(folder, { recursive: true });
  }
}
