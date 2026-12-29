// Checks the rail path finder on real map data: the reference journeys (docs/in-depth/reference-journeys.md) must keep
// their line and length. Local only, because it needs data/. Usage: npm run check:routes
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { distance } from '../src/core/distance.ts';
import type { Call, LngLat } from '../src/core/journey.ts';
import { buildRailNetwork } from '../src/modes/rail/network.ts';
import { readOplWays } from '../src/modes/rail/opl.ts';
import { createRailPathFinder } from '../src/modes/rail/path-finder.ts';

const root = join(import.meta.dirname, '..');
const waysFile = join(root, 'data', 'rail', 'ways.opl');
const references = join(root, 'data', 'routing', 'results');

/** Metres. */
const MAX_DEVIATION = 200;
const MAX_DISTANCE_TO_STATION = 50;
/** Stations on the way must be this close to the line, stations on other lines at least this far. */
const MAX_DISTANCE_TO_PASSED = 300;
const MIN_DISTANCE_TO_AVOIDED = 1000;

const PARIS_NORD: LngLat = [2.3552, 48.8802];
const BRUSSELS_MIDI: LngLat = [4.3357, 50.8354];
const MADRID_CHAMARTIN: LngLat = [-3.683, 40.4712];
const BARCELONA_SANTS: LngLat = [2.1404, 41.3789];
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
  passes?: Record<string, LngLat>;
  /** Stations on lines the train does not take. */
  avoids?: Record<string, LngLat>;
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
  console.error(`Missing ${waysFile}. Get it with: npm run setup`);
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
  // Sources of the lengths: docs/in-depth/reference-journeys.md.
  {
    name: 'paris-brussels-cologne',
    stops: [PARIS_NORD, BRUSSELS_MIDI, [6.9587, 50.943]],
    expected: 535.7,
    tolerance: 2,
    passes: {
      'Haute-Picardie TGV': [2.8323, 49.8612],
      'Liège-Guillemins': [5.5667, 50.6243],
      'Aachen Hbf': [6.0915, 50.7678],
    },
    avoids: {
      'Lille-Europe': [3.0758, 50.6392],
      Mons: [3.9447, 50.4561],
      Namur: [4.8625, 50.469],
      Tienen: [4.9256, 50.8078],
      'Verviers-Central': [5.8549, 50.5881],
    },
  },
  {
    name: 'brussels-amsterdam',
    stops: [BRUSSELS_MIDI, [4.9003, 52.3791]],
    // The operator's line runs 2 km further east between Brussels and Mechelen.
    expected: 214.1,
    tolerance: 3,
    passes: {
      'Antwerpen-Centraal': [4.421, 51.2155],
      'Rotterdam Centraal': [4.4688, 51.9251],
      Schiphol: [4.7615, 52.3088],
    },
    avoids: {
      Roosendaal: [4.4566, 51.5399],
      Gouda: [4.7029, 52.0176],
      'Den Haag HS': [4.3227, 52.0696],
    },
  },
  {
    name: 'madrid-barcelona',
    stops: [[-3.6898, 40.406], [-0.9099, 41.6584], BARCELONA_SANTS],
    // The high-speed line avoids Zaragoza and Lleida: calling at Zaragoza adds a few kilometres.
    expected: 621,
    tolerance: 5,
    passes: {
      'Guadalajara-Yebes': [-3.1243, 40.5873],
      Calatayud: [-1.6385, 41.3463],
      'Camp de Tarragona': [1.2727, 41.1921],
    },
    avoids: {
      Guadalajara: [-3.1822, 40.6441],
      Caspe: [-0.0423, 41.2401],
      Reus: [1.1002, 41.1606],
      Tarragona: [1.2434, 41.1189],
    },
  },
  {
    // Iberian gauge all the way.
    name: 'madrid-avila-salamanca',
    stops: [MADRID_CHAMARTIN, [-4.6829, 40.6572], [-5.6487, 40.9715]],
    expected: 231.7,
    tolerance: 2,
    passes: {
      'El Escorial': [-4.1322, 40.5851],
      'Peñaranda de Bracamonte': [-5.2065, 40.8981],
    },
    avoids: {
      'Segovia-Guiomar': [-4.0957, 40.9106],
      Arévalo: [-4.702, 41.0476],
      'Medina del Campo': [-4.9154, 41.3083],
    },
  },
  {
    // Standard gauge to Taboadela, then Iberian gauge.
    name: 'madrid-santiago',
    stops: [MADRID_CHAMARTIN, [-5.7399, 41.516], [-7.8727, 42.3506], [-8.5447, 42.8705]],
    expected: 550.8,
    tolerance: 3,
    passes: {
      'Segovia-Guiomar': [-4.0957, 40.9106],
      'Medina del Campo AV': [-4.9229, 41.2912],
      'Sanabria AV': [-6.565, 42.0448],
    },
    avoids: {
      Ávila: [-4.6829, 40.6572],
      'Valladolid-Campo Grande': [-4.727, 41.6422],
      'Monforte de Lemos': [-7.5032, 42.5295],
    },
  },
  {
    // Standard gauge to León, then Iberian gauge under the Pajares pass.
    name: 'madrid-gijon',
    stops: [MADRID_CHAMARTIN, [-4.727, 41.6422], [-5.5824, 42.5959], [-5.6758, 43.5377]],
    expected: 483,
    tolerance: 7,
    passes: { 'Segovia-Guiomar': [-4.0957, 40.9106], 'Pola de Lena': [-5.831, 43.1587] },
    avoids: { Ávila: [-4.6829, 40.6572], Arévalo: [-4.702, 41.0476] },
  },
  {
    name: 'paris-barcelona',
    stops: [
      [2.3735, 48.8449],
      [4.9787, 44.9915],
      [4.3658, 43.8323],
      [3.8807, 43.6047],
      [3.0059, 43.1904],
      [2.8798, 42.6963],
      [2.9435, 42.2648],
      [2.817, 41.9794],
      BARCELONA_SANTS,
    ],
    expected: 1079,
    tolerance: 8,
    avoids: {
      'Lyon Part-Dieu': [4.8594, 45.7606],
      'Toulouse Matabiau': [1.4536, 43.6112],
      Cerbère: [3.1634, 42.4418],
      Figueres: [2.9693, 42.265],
    },
  },
];

const loadStart = performance.now();
const network = await buildRailNetwork(readOplWays(waysFile));
const finder = createRailPathFinder(network);
const seconds = ((performance.now() - loadStart) / 1000).toFixed(1);
const megabytes = Math.round(process.memoryUsage().rss / 1e6);
console.log(`Loaded ${network.tracks.length} tracks in ${seconds} s, ${megabytes} MB of memory`);

for (const { name, stops, expected, tolerance = 0, referenceLine, reaches, passes = {}, avoids = {} } of routes) {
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
    for (const [station, position] of Object.entries(passes)) {
      const metres = deviation([position], path.line);
      if (metres <= MAX_DISTANCE_TO_PASSED) continue;
      results.push(`misses ${station} by ${Math.round(metres)} m`);
      passed = false;
    }
    for (const [station, position] of Object.entries(avoids)) {
      const metres = deviation([position], path.line);
      if (metres >= MIN_DISTANCE_TO_AVOIDED) continue;
      results.push(`${Math.round(metres)} m from ${station}, on another line`);
      passed = false;
    }
    if (!passed) process.exitCode = 1;
    console.log(`${passed ? 'ok  ' : 'FAIL'} ${name}: ${results.join(', ')} (${milliseconds} ms)`);
  } catch (error) {
    process.exitCode = 1;
    console.log(`FAIL ${name}: ${error instanceof Error ? error.message : error}`);
  }
}
