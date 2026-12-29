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
import { type Page, withPage } from './page.ts';
import { createStationDirectory } from './station-directory.ts';
import { createTrainSearch } from './train-search.ts';

// Described in docs/in-depth/architecture.md, with the ports.
const data = resolve(process.env.VOYAGE_EYE_DATA || fileURLToPath(new URL('../../data', import.meta.url)));

interface Options {
  port: number;
  /** Called when the server is ready. */
  onReady: (address: string) => void;
  /** Gives the finished page, to serve it next to the API. Called once the port is ours. */
  loadPage?: () => Page;
}

/** Starts the server, or stops the program with a message when it cannot use the port. */
export function startServer({ port, onReady, loadPage }: Options): void {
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
    if (error.code === 'EADDRINUSE') {
      console.error(`Port ${port} is used. Another copy of Voyage Eye is probably running: stop it first.`);
    } else if (error.code === 'EACCES') {
      console.error(
        `This computer does not allow port ${port}. docs/in-depth/architecture.md says how to choose another one.`,
      );
    } else throw error;
    process.exit(1);
  });
  // Local only: the server must not be reachable from the network.
  server.listen(port, '127.0.0.1', () => {
    const page = loadPage?.();
    // Only once the port is ours: opening may convert the journeys, which another copy still running could not read. A
    // request made meanwhile waits, because nothing here gives way to anything else.
    const journeys = openJourneyStore(join(data, 'voyage-eye.sqlite'));
    const app = createApp({ stations, journeys, paths, trains, coverage });
    server.on('request', getRequestListener(page ? withPage(page, app.fetch) : app.fetch));
    onReady(`http://127.0.0.1:${port}`);
    stations.preload();
  });
}
