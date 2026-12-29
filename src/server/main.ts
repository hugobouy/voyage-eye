import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getRequestListener } from '@hono/node-server';
import { indicativePathFinder } from '../modes/indicative/path-finder.ts';
import { hasRailNetwork, loadRailPathFinder } from '../modes/rail/load.ts';
import { RAIL_REGIONS } from '../modes/rail/regions.ts';
import { createGtfsSources } from '../providers/gtfs/source.ts';
import { MISSING_TIMETABLES } from '../providers/missing.ts';
import { createNetexSources } from '../providers/netex/source.ts';
import { ports } from '../providers/ports/ports.ts';
import { loadTrainlineStations } from '../providers/trainline/stations.ts';
import { createApp } from './app.ts';
import { createCoverage } from './coverage.ts';
import { openJourneyStore } from './journey-store.ts';
import { createLazyPathFinder } from './lazy-path-finder.ts';
import { createStationDirectory } from './station-directory.ts';
import { createTrainSearch } from './train-search.ts';

// These two settings are described in docs/architecture.md.
const data = resolve(process.env.VOYAGE_EYE_DATA || fileURLToPath(new URL('../../data', import.meta.url)));
const port = Number(process.env.VOYAGE_EYE_API_PORT || 8787);
mkdirSync(data, { recursive: true });

const stations = createStationDirectory(() => loadTrainlineStations(join(data, 'stations')), ports);
const railNetwork = join(data, 'rail', 'ways.opl');
const paths = {
  rail: createLazyPathFinder(() => loadRailPathFinder(railNetwork)),
  ferry: indicativePathFinder,
  bus: indicativePathFinder,
};
// Daily copies, and older ones taken from an archive.
const copies = [join(data, 'snapshots'), join(data, 'archive')];
const timetables = [...createGtfsSources(copies), ...createNetexSources(copies)];
const trains = createTrainSearch(timetables, stations);
const coverage = createCoverage(timetables, MISSING_TIMETABLES, RAIL_REGIONS, () => hasRailNetwork(railNetwork));

const server = createServer();
server.once('error', (error: NodeJS.ErrnoException) => {
  if (error.code !== 'EADDRINUSE') throw error;
  console.error(`Port ${port} is used. Another copy of Voyage Eye is probably running: stop it first.`);
  process.exit(1);
});
// Local only: the server must not be reachable from the network.
server.listen(port, '127.0.0.1', () => {
  // Only once the port is ours: opening may convert the journeys, which another copy still running could not read. A
  // request made meanwhile waits, because opening does not give way to anything else.
  const journeys = openJourneyStore(join(data, 'voyage-eye.sqlite'));
  const app = createApp({ stations, journeys, paths, trains, coverage });
  server.on('request', getRequestListener(app.fetch));
  console.log(`API on http://127.0.0.1:${port}`);
  stations.preload();
});
