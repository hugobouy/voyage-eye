// Downloads what the app needs into the data folder: railways, stations, and timetables of today and of the past.
// It can be interrupted and run again: what is already there is not downloaded again.
// Usage: npm run setup, or node scripts/setup.mjs [--yes] [--rail-file <path>] [--replace-rail] [--without-past]
// --yes starts without asking. --rail-file takes the rail network from a file instead of downloading it.
// --replace-rail also replaces a rail network that is already there and is not the ready-made one.
// --without-past leaves out the timetables of the past, which take the longest.
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { createGtfsSources } from '../src/providers/gtfs/source.ts';
import { createNetexSources } from '../src/providers/netex/source.ts';
import { loadTrainlineStations } from '../src/providers/trainline/stations.ts';
import { fillArchive } from './archive.mjs';
import { DATA } from './data-folder.mjs';
import { installRailFile, railFileState } from './rail-file.mjs';
import { saveSnapshot } from './snapshot.mjs';
import { chooseSources } from './sources.mjs';

/** Measured on 2026-12-29. Timetables change every day, so theirs are rounded up. */
const MEGABYTES = { stations: 16, today: 20, past: 60 };

const RETRY = 'npm run setup';
const names = new Map([...createGtfsSources([]), ...createNetexSources([])].map(({ id, name }) => [id, name]));
const nameOf = (id) => names.get(id) ?? id;

/** What there is to do, as shown to the user before anything is downloaded. */
export async function plan({ data, network, replaceRail, from, withoutPast }) {
  const rail = await railFileState(data, network);
  const needsRail = rail === 'missing' || (rail === 'other' && Boolean(replaceRail));
  const lines = [];
  let total = MEGABYTES.today;
  const add = (megabytes, what) => lines.push(`  ${`${megabytes} MB`.padStart(6)}  ${what}`);
  if (needsRail && from) lines.push(`    file  railways of ${network.date}, from ${from}`);
  else if (needsRail) {
    const megabytes = Math.ceil(network.bytes / 1e6);
    total += megabytes;
    add(megabytes, `railways, OpenStreetMap data of ${network.date}`);
  }
  if (!existsSync(join(data, 'stations', 'stations.csv'))) {
    total += MEGABYTES.stations;
    add(MEGABYTES.stations, 'list of stations, from Trainline');
  }
  add(MEGABYTES.today, "today's timetables, from the railway companies and national portals");
  if (!withoutPast) {
    total += MEGABYTES.past;
    add(MEGABYTES.past, 'timetables since January 2026, from the Transitous archive');
  }
  if (rail === 'other' && !replaceRail) {
    lines.push(
      '',
      `The rail network already there is not the ready-made one of ${network.date}. It is kept.`,
      'To replace it: node scripts/setup.mjs --replace-rail',
    );
  }
  return { needsRail, lines, total };
}

/** Does everything it can, also after a failure. Returns what is missing at the end, in words for the user. */
export async function setUp({ data, network, needsRail, from, withoutPast, sources, log, onProgress }) {
  const missing = [];
  async function attempt(run, consequence) {
    try {
      await run();
    } catch (error) {
      log(`  Failed: ${reasonOf(error)}`);
      missing.push(consequence);
    }
  }

  log('Railways');
  if (needsRail) {
    await attempt(async () => {
      await installRailFile(data, network, { from, onProgress });
      log('  Ready.');
    }, 'The railways. Trains have no route, so no video. Ferries and buses work.');
  } else log('  Already there.');

  log('Stations');
  await attempt(async () => {
    await loadTrainlineStations(join(data, 'stations'));
    log('  Ready.');
  }, 'The list of stations. No journey can be added without it. The app tries again when it is used.');

  log("Today's timetables");
  await Promise.all(
    sources.map((source) => {
      const name = nameOf(source.id);
      return attempt(async () => {
        try {
          log(`  ${name}: ${await saveSnapshot(source, { data, onlyMissing: true })}`);
        } catch (error) {
          throw new Error(`${name}, ${reasonOf(error)}`);
        }
      }, `The timetable of ${name} of today. Its recent trains may not be found. They can be entered by hand.`);
    }),
  );

  if (withoutPast) return missing;
  log('Past timetables. This takes a few minutes: the archive is a free public service, so we ask slowly.');
  await attempt(async () => {
    const failed = await fillArchive(sources, { data, log: (line) => log(`  ${line}`), detail: () => {} });
    for (const id of new Set(failed.map((copy) => copy.id))) {
      const dates = failed.filter((copy) => copy.id === id).map(({ date }) => date);
      missing.push(
        `Past timetables of ${nameOf(id)}, saved on ${dates.join(', ')}. Trains after these days may not be found.`,
      );
    }
  }, 'Some past timetables. Trains of past months may not be found. They can be entered by hand.');

  return missing;
}

/** fetch only says "fetch failed", and keeps the reason inside. */
function reasonOf(error) {
  const cause = error.cause?.code ?? error.cause?.message;
  return cause ? `${error.message} (${cause})` : error.message;
}

async function agrees() {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    // Also "no" when the terminal is closed, or on Ctrl-C.
    const closed = new Promise((resolve) => terminal.once('close', () => resolve('')));
    const answer = await Promise.race([terminal.question('Download now? [y/N] ').catch(() => ''), closed]);
    return /^y(es)?$/i.test(answer.trim());
  } finally {
    terminal.close();
  }
}

function readOptions() {
  try {
    return parseArgs({
      options: {
        yes: { type: 'boolean', default: false },
        'rail-file': { type: 'string' },
        'replace-rail': { type: 'boolean', default: false },
        'without-past': { type: 'boolean', default: false },
      },
    }).values;
  } catch (error) {
    console.error(error.message);
    console.error('Usage: node scripts/setup.mjs [--yes] [--rail-file <path>] [--replace-rail] [--without-past]');
    process.exit(2);
  }
}

if (import.meta.main) {
  const options = readOptions();
  const from = options['rail-file'];
  const withoutPast = options['without-past'];
  if (from && !existsSync(from)) {
    console.error(`No such file: ${from}`);
    process.exit(2);
  }
  const network = JSON.parse(await readFile(join(import.meta.dirname, 'rail-network.json'), 'utf8'));
  const { needsRail, lines, total } = await plan({
    data: DATA,
    network,
    replaceRail: options['replace-rail'],
    from,
    withoutPast,
  });

  console.log(`Voyage Eye needs data on this computer, in ${DATA}:\n`);
  for (const line of lines) console.log(line);
  console.log(
    `\nAt most ${total} MB to download: what is already there is skipped. It takes about 250 MB on the disk.`,
  );
  if (!options.yes && !process.stdin.isTTY) {
    console.error('Nothing was downloaded, because this is not a terminal where you can answer.');
    console.error('To start without the question: node scripts/setup.mjs --yes');
    process.exit(1);
  }
  if (!options.yes && !(await agrees())) {
    console.log('Nothing was downloaded.');
    process.exit(1);
  }

  process.on('SIGINT', () => {
    console.log(`\nStopped. To continue: ${RETRY}`);
    process.exit(130);
  });
  let shown = 0;
  const onProgress = (share) => {
    const percent = Math.floor(share * 100);
    if (percent < shown + 10) return;
    shown = percent - (percent % 10);
    console.log(`  ${shown} %`);
  };
  const sources = await chooseSources();
  const missing = await setUp({
    data: DATA,
    network,
    needsRail,
    from,
    withoutPast,
    sources,
    log: console.log,
    onProgress,
  });

  if (missing.length > 0) {
    console.log('\nNot everything could be downloaded. Missing:');
    for (const line of missing) console.log(`- ${line}`);
    console.log(`\nTo try again, now or later: ${RETRY}. What is saved is kept.`);
    process.exitCode = 1;
  } else console.log('\nEverything is ready.');
  console.log('To start the app: npm start');
}
