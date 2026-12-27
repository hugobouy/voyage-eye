// Checks the rail path finder on real map data: the reference journeys (docs/reference-journeys.md) must keep
// their line and length. Local only, because it needs data/. Usage: npm run check:routes
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Call, LngLat } from '../src/core/journey.ts';
import { distance } from '../src/modes/rail/geometry.ts';
import { buildRailNetwork } from '../src/modes/rail/network.ts';
import { readOplWays } from '../src/modes/rail/opl.ts';
import { createRailPathFinder } from '../src/modes/rail/path-finder.ts';

const root = join(import.meta.dirname, '..');
const waysFile = join(root, 'data', 'rail', 'ways.opl');
const references = join(root, 'data', 'routing', 'results');

/** Metres. */
const MAX_DEVIATION = 200;
const MAX_DISTANCE_TO_STATION = 50;

const MARSEILLE_ST_CHARLES: LngLat = [5.3806, 43.3027];

interface Route {
  name: string;
  stops: LngLat[];
  /** Kilometres. */
  expected?: number;
  tolerance?: number;
  referenceLine?: LngLat[];
  /** A point the line must reach, within `MAX_DISTANCE_TO_STATION`. */
  reaches?: LngLat;
}

async function readJson<T>(...path: string[]): Promise<T> {
  return JSON.parse(await readFile(join(references, ...path), 'utf8'));
}

async function referenceRoutes(): Promise<Route[]> {
  const journeys = await readJson<Record<string, { stops: [name: string, lat: number, lng: number][] }>>(
    'scripts',
    'journeys.json',
  );
  return Promise.all(
    Object.entries(journeys).map(async ([name, { stops }]) => {
      const { features } = await readJson<{
        features: [{ properties: { distance_m: number }; geometry: { coordinates: LngLat[] } }];
      }>(`${name}.geojson`);
      const [{ properties, geometry }] = features;
      return {
        name,
        stops: stops.map(([, lat, lng]): LngLat => [lng, lat]),
        expected: properties.distance_m / 1000,
        tolerance: 0.5,
        referenceLine: geometry.coordinates,
      };
    }),
  );
}

function distanceToSegment(point: LngLat, a: LngLat, b: LngLat): number {
  const scale = Math.cos((point[1] * Math.PI) / 180);
  const [dx, dy] = [(b[0] - a[0]) * scale, b[1] - a[1]];
  const [px, py] = [(point[0] - a[0]) * scale, point[1] - a[1]];
  const squaredLength = dx * dx + dy * dy;
  const ratio = squaredLength > 0 ? Math.min(1, Math.max(0, (px * dx + py * dy) / squaredLength)) : 0;
  return distance(point, [a[0] + (b[0] - a[0]) * ratio, a[1] + (b[1] - a[1]) * ratio]);
}

/** Largest distance from a point of `line` to `other`, in metres. */
function deviation(line: LngLat[], other: LngLat[]): number {
  let largest = 0;
  for (const point of line) {
    let nearest = Number.POSITIVE_INFINITY;
    for (let i = 1; i < other.length; i++) {
      nearest = Math.min(nearest, distanceToSegment(point, other[i - 1] as LngLat, other[i] as LngLat));
    }
    largest = Math.max(largest, nearest);
  }
  return largest;
}

function toCall(position: LngLat, index: number): Call {
  return { station: { id: `${index}`, name: `Stop ${index}`, position, timeZone: 'UTC' } };
}

if (!existsSync(waysFile)) {
  console.error(`Missing ${waysFile}. Create it with: scripts/rail-network.sh`);
  process.exit(1);
}

const routes: Route[] = [
  ...(await referenceRoutes()),
  {
    name: 'london-edinburgh',
    stops: [
      [-0.1233, 51.5308],
      [-3.1899, 55.9521],
    ],
    expected: 632,
    tolerance: 1,
  },
  {
    // The train reverses in a terminus: it must go up to the station, not turn back on the way.
    name: 'lyon-marseille-nice',
    stops: [[4.8594, 45.7606], MARSEILLE_ST_CHARLES, [7.2619, 43.7046]],
    reaches: MARSEILLE_ST_CHARLES,
  },
];

const loadStart = performance.now();
const network = await buildRailNetwork(readOplWays(waysFile));
const finder = createRailPathFinder(network);
const seconds = ((performance.now() - loadStart) / 1000).toFixed(1);
const megabytes = Math.round(process.memoryUsage().rss / 1e6);
console.log(`Loaded ${network.tracks.length} tracks in ${seconds} s, ${megabytes} MB of memory`);

for (const { name, stops, expected, tolerance = 0, referenceLine, reaches } of routes) {
  try {
    const start = performance.now();
    const path = await finder.find(stops.map(toCall));
    const milliseconds = Math.round(performance.now() - start);

    const kilometres = path.distance / 1000;
    const results = [`${kilometres.toFixed(1)} km`];
    let passed = true;
    if (expected !== undefined) {
      results.push(`expected ${expected.toFixed(1)}`);
      passed &&= Math.abs(kilometres - expected) <= tolerance;
    }
    if (referenceLine) {
      const metres = Math.max(deviation(path.line, referenceLine), deviation(referenceLine, path.line));
      results.push(`at most ${Math.round(metres)} m apart`);
      passed &&= metres <= MAX_DEVIATION;
    }
    if (reaches) {
      const metres = deviation([reaches], path.line);
      results.push(`${Math.round(metres)} m from the station`);
      passed &&= metres <= MAX_DISTANCE_TO_STATION;
    }
    if (!passed) process.exitCode = 1;
    console.log(`${passed ? 'ok  ' : 'FAIL'} ${name}: ${results.join(', ')} (${milliseconds} ms)`);
  } catch (error) {
    process.exitCode = 1;
    console.log(`FAIL ${name}: ${error instanceof Error ? error.message : error}`);
  }
}
