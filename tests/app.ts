import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { serve } from '@hono/node-server';
import { createServer } from 'vite';
import { indicativePathFinder } from '../src/modes/indicative/path-finder.ts';
import { loadRailPathFinder } from '../src/modes/rail/load.ts';
import { ports } from '../src/providers/ports/ports.ts';
import { parseStations } from '../src/providers/trainline/parse.ts';
import { createApp } from '../src/server/app.ts';
import { openJourneyStore } from '../src/server/journey-store.ts';
import { createLazyPathFinder } from '../src/server/lazy-path-finder.ts';
import { createStationDirectory } from '../src/server/station-directory.ts';
import { createTrainSearch } from '../src/server/train-search.ts';

const FIXTURES = join(import.meta.dirname, 'fixtures');
const WEB = join(import.meta.dirname, '../src/web');

/**
 * Starts the real API and page, like `npm run dev` but with fixtures. The ports are free ones, so it never meets an
 * app that is already running. Journeys are kept in memory, and nothing here knows the data folder.
 */
export async function startApp() {
  const stations = createStationDirectory(
    async () => parseStations(await readFile(join(FIXTURES, 'stations.csv'), 'utf8')),
    ports,
  );
  const journeys = openJourneyStore(':memory:');
  const paths = {
    rail: createLazyPathFinder(() => loadRailPathFinder(join(FIXTURES, 'ways.opl'))),
    ferry: indicativePathFinder,
    bus: indicativePathFinder,
  };
  const trains = createTrainSearch([], stations);
  const { fetch } = createApp({ stations, journeys, paths, trains });

  const api = serve({ fetch, hostname: '127.0.0.1', port: 0 });
  await new Promise((resolve) => api.once('listening', resolve));

  const page = await createServer({
    configFile: join(WEB, 'vite.config.ts'),
    root: WEB,
    // Not the one of `npm run dev`, which may be running from the same folder. One for each worker of Playwright, so that
    // `--fully-parallel --workers 3` can be used on a fast computer.
    cacheDir: join(import.meta.dirname, `../node_modules/.cache/vite-tests-${process.env.TEST_PARALLEL_INDEX ?? 0}`),
    logLevel: 'warn',
    server: {
      port: 0,
      proxy: { '/api/': `http://127.0.0.1:${(api.address() as AddressInfo).port}` },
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
      await new Promise((resolve) => api.close(resolve));
      journeys.close();
    },
  };
}
