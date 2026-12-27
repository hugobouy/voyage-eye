import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { loadRailPathFinder } from '../modes/rail/load.ts';
import { createGtfsSources } from '../providers/gtfs/source.ts';
import { loadTrainlineStations } from '../providers/trainline/stations.ts';
import { createApp } from './app.ts';
import { openJourneyStore } from './journey-store.ts';
import { createLazyPathFinder } from './lazy-path-finder.ts';
import { createStationDirectory } from './station-directory.ts';
import { createTrainSearch } from './train-search.ts';

// These two settings are described in docs/architecture.md.
const data = resolve(process.env.VOYAGE_EYE_DATA || fileURLToPath(new URL('../../data', import.meta.url)));
const port = Number(process.env.VOYAGE_EYE_API_PORT || 8787);
mkdirSync(data, { recursive: true });

const stations = createStationDirectory(() => loadTrainlineStations(join(data, 'stations')));
const journeys = openJourneyStore(join(data, 'voyage-eye.sqlite'));
const paths = createLazyPathFinder(() => loadRailPathFinder(join(data, 'rail', 'ways.opl')));
// Daily copies, and older ones taken from an archive.
const timetables = createGtfsSources([join(data, 'snapshots'), join(data, 'archive')]);
const trains = createTrainSearch(timetables, stations);
const app = createApp({ stations, journeys, paths, trains });

// Local only: the server must not be reachable from the network.
serve({ fetch: app.fetch, hostname: '127.0.0.1', port }, (address) => {
  console.log(`API on http://${address.address}:${address.port}`);
  stations.preload();
});
