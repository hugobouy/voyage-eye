import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { loadRailPathFinder } from '../modes/rail/load.ts';
import { loadTrainlineStations } from '../providers/trainline/stations.ts';
import { createApp } from './app.ts';
import { openJourneyStore } from './journey-store.ts';
import { createLazyPathFinder } from './lazy-path-finder.ts';
import { createStationDirectory } from './station-directory.ts';

const data = fileURLToPath(new URL('../../data', import.meta.url));
mkdirSync(data, { recursive: true });

const stations = createStationDirectory(() => loadTrainlineStations(join(data, 'stations')));
const journeys = openJourneyStore(join(data, 'voyage-eye.sqlite'));
const paths = createLazyPathFinder(() => loadRailPathFinder(join(data, 'rail', 'ways.opl')));
const app = createApp({ stations, journeys, paths });

// Local only: the server must not be reachable from the network.
serve({ fetch: app.fetch, hostname: '127.0.0.1', port: 8787 }, (address) => {
  console.log(`API on http://${address.address}:${address.port}`);
  stations.preload();
});
