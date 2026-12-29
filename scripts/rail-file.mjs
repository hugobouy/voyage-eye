import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, open as openFile, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';

// Puts the ready-made rail network in the data folder. `network` is the description in rail-network.json.

/** "missing", "current", or "other": an older one, or one made on this computer by rail-network.sh. */
export async function railFileState(data, network) {
  const size = await sizeOf(join(data, 'rail', 'ways.opl'));
  if (!size) return 'missing';
  return size === network.unpackedBytes ? 'current' : 'other';
}

/** Replaces the rail network. `from` is a file to use instead of downloading it. `onProgress` gets a share, 0 to 1. */
export async function installRailFile(data, network, { from, onProgress = () => {} } = {}) {
  const folder = join(data, 'rail');
  const output = join(folder, 'ways.opl');
  const download = join(folder, 'ways.opl.gz.part');
  await mkdir(folder, { recursive: true });
  try {
    if (!from) await write(download, await open(network.url), limit(network.bytes, onProgress));
    const packed = from ?? download;
    // Checked before it is unpacked: a hostile file could unpack to fill the disk.
    if ((await sha256Of(packed)) !== network.sha256) {
      throw new Error('the file is damaged, or is not the expected one (wrong SHA-256)');
    }
    await write(`${output}.part`, createReadStream(packed), createGunzip());
    // Renamed once complete, so that an interruption never leaves half a file under the final name.
    await rename(`${output}.part`, output);
  } finally {
    await rm(download, { force: true });
    await rm(`${output}.part`, { force: true });
  }
}

/**
 * Opens the file before anything else, and closes it also after a failure. A write stream opens it by itself, but later: after a
 * quick failure, it could make the file again once it was deleted.
 */
async function write(file, ...steps) {
  await using handle = await openFile(file, 'w');
  await pipeline(...steps, handle.createWriteStream());
}

async function open(url) {
  // No time limit for the whole file, for slow connections. Node.js gives up after 5 minutes without any data.
  const response = await fetch(url, { headers: { 'user-agent': 'rail-network/0.1' } });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.body;
}

function limit(bytes, onProgress) {
  return async function* (chunks) {
    let received = 0;
    for await (const chunk of chunks) {
      received += chunk.length;
      if (received > bytes) throw new Error('the file is larger than expected');
      onProgress(received / bytes);
      yield chunk;
    }
  };
}

async function sha256Of(file) {
  const hash = createHash('sha256');
  await pipeline(createReadStream(file), hash);
  return hash.digest('hex');
}

async function sizeOf(file) {
  try {
    return (await stat(file)).size;
  } catch (error) {
    if (error.code === 'ENOENT') return 0;
    throw error;
  }
}
