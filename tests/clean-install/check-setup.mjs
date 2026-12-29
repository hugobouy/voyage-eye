// After `npm run setup`: runs it once more, which must find everything there, and fails when something is missing.
// Usage: node tests/clean-install/check-setup.mjs [options of setup]
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA } from '../../scripts/data-folder.mjs';
import { railFileState } from '../../scripts/rail-file.mjs';

const scripts = join(import.meta.dirname, '../../scripts');

function stop(message) {
  console.log(`::error::${message}`);
  process.exit(1);
}

/** On the page of the run too, for the person who reads the result. */
function report(message) {
  console.log(`::notice::${message}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${message}\n\n`);
}

// Or the second run would hide that the first did nothing.
if (!existsSync(join(DATA, 'stations', 'stations.csv')) || !existsSync(join(DATA, 'snapshots'))) {
  stop('npm run setup has saved nothing.');
}

const again = spawnSync(process.execPath, [join(scripts, 'setup.mjs'), ...process.argv.slice(2)], {
  encoding: 'utf8',
});
console.log(`${again.stdout}${again.stderr}`);

const missing = again.stdout.split(/\r?\n/).filter((line) => line.startsWith('- '));
if (missing.length > 0) stop(`Missing after npm run setup: ${missing.join(' ')}`);
if (again.status !== 0) stop(`npm run setup ended with ${again.status}.`);

const network = JSON.parse(await readFile(join(scripts, 'rail-network.json'), 'utf8'));
if ((await railFileState(DATA, network)) !== 'current') stop('The published file of the railways is not installed.');
report(`Railways: the published file of ${network.date}.`);
