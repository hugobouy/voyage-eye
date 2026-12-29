// After `npm run setup`: runs it once more, which must find everything there, and fails when something is missing.
// Only the railways may be missing, as long as their file is not published: a line written by hand then replaces them.
// Usage: node tests/clean-install/check-setup.mjs [options of setup]
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync } from 'node:fs';
import { copyFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA } from '../../scripts/data-folder.mjs';
import { railFileState } from '../../scripts/rail-file.mjs';

const scripts = join(import.meta.dirname, '../../scripts');

function stop(message) {
  console.log(`::error::${message}`);
  process.exit(1);
}

/** On the page of the run too, for the person who reads the result. */
function report(message, kind = 'notice') {
  console.log(`::${kind}::${message}`);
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

const network = JSON.parse(await readFile(join(scripts, 'rail-network.json'), 'utf8'));
if ((await railFileState(DATA, network)) === 'current') {
  report(`Railways: the published file of ${network.date}.`);
} else {
  const { status } = await fetch(network.url, { method: 'HEAD' });
  if (status !== 404) stop(`The file of the railways is not installed, and its address answers ${status}.`);
  await copyFile(join(import.meta.dirname, 'ways.opl'), join(DATA, 'rail', 'ways.opl'));
  report(
    'Railways: NOT TESTED. Their file is not published yet (404), so a line written by hand replaces it.',
    'warning',
  );
}

// Last, so that the video can still be tried without a service that does not answer today.
const missing = again.stdout.split(/\r?\n/).filter((line) => line.startsWith('- '));
const others = missing.filter((line) => !line.startsWith('- The railways.'));
if (others.length > 0) stop(`Missing after npm run setup: ${others.join(' ')}`);
if (again.status !== 0 && missing.length === 0) stop(`npm run setup ended with ${again.status}.`);
