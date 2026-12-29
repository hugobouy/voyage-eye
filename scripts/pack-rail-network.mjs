// For maintainers: makes the ready-made rail network that `npm run setup` downloads (D8), from data/rail/ways.opl.
// Writes the compressed file and its licence notice to data/rail/release, and their description to
// scripts/rail-network.json. It uploads nothing: docs/in-depth/data-sources.md has the next steps.
// Usage: node scripts/pack-rail-network.mjs <date of the OpenStreetMap data, YYYY-MM-DD>
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { constants, gzipSync } from 'node:zlib';
import { RAIL_REGIONS } from '../src/modes/rail/regions.ts';
import { DATA } from './data-folder.mjs';

const RELEASES = 'https://github.com/hugobouy/voyage-eye/releases/download';

/** The same input gives the same bytes, with the same version of Node.js: no name and no time inside. */
export function pack(ways) {
  const packed = gzipSync(ways, { level: constants.Z_BEST_COMPRESSION });
  // This byte names the operating system. 255 means "unknown".
  packed[9] = 255;
  return packed;
}

export function describe(date, ways, packed) {
  const name = `rail-network-${date}`;
  return {
    date,
    url: `${RELEASES}/${name}/${name}.opl.gz`,
    sha256: createHash('sha256').update(packed).digest('hex'),
    bytes: packed.length,
    unpackedBytes: ways.length,
  };
}

const notice = (date) => `Rail network of Voyage Eye, ${date}

© OpenStreetMap contributors
https://www.openstreetmap.org/copyright

This database is made available under the Open Database License (ODbL) 1.0:
https://opendatacommons.org/licenses/odbl/1-0/

It is made from OpenStreetMap data of ${date}, in extracts by Geofabrik (https://download.geofabrik.de):
${RAIL_REGIONS.map(({ extract }) => `- europe/${extract}`).join('\n')}

What was changed:
- Only railway tracks are kept (railway=rail), without those of yards (service=yard), and the places where trains
  change gauge (railway=gauge_conversion).
- Of the tags of a track, only railway, gauge, service, usage, highspeed and maxspeed are kept.
- The regions are joined. A track in several of them is there once, in its newest version.
- The coordinates of the nodes are written in the tracks.

The script that does this: https://github.com/hugobouy/voyage-eye/blob/main/scripts/rail-network.sh
The file is text in the OPL format, compressed with gzip.
`;

if (import.meta.main) {
  const date = process.argv[2] ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !new Date(date).toJSON()?.startsWith(date)) {
    console.error('Usage: node scripts/pack-rail-network.mjs <date of the OpenStreetMap data, YYYY-MM-DD>');
    process.exit(2);
  }
  const ways = await readFile(join(DATA, 'rail', 'ways.opl'));
  const packed = pack(ways);
  const network = describe(date, ways, packed);
  const release = join(DATA, 'rail', 'release');
  await mkdir(release, { recursive: true });
  await writeFile(join(release, `rail-network-${date}.opl.gz`), packed);
  await writeFile(join(release, `rail-network-${date}-NOTICE.txt`), notice(date));
  await writeFile(join(import.meta.dirname, 'rail-network.json'), `${JSON.stringify(network, null, 2)}\n`);
  console.log(`Written to ${release}: ${(network.bytes / 1e6).toFixed(1)} MB, SHA-256 ${network.sha256}`);
}
