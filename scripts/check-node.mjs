// Stops with a clear message when Node.js is too old. npm only checks the version during an installation.
import { readFileSync } from 'node:fs';

const { engines } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const needed = Number.parseInt(engines.node.replace('>=', ''), 10);

if (Number.parseInt(process.versions.node, 10) < needed) {
  console.error(`Voyage Eye needs Node.js ${needed} or newer. This is Node.js ${process.versions.node}.`);
  process.exit(1);
}
