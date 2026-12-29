import { stat } from 'node:fs/promises';
import { buildRailNetwork } from './network.ts';
import { readOplWays } from './opl.ts';
import { createRailPathFinder, type RailPathFinder } from './path-finder.ts';

/** Whether the file is there, without reading it. */
export async function hasRailNetwork(file: string): Promise<boolean> {
  try {
    return (await stat(file)).size > 0;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}

/** Reads the file that `npm run setup` downloads, or scripts/rail-network.sh makes. Rejects when it is missing or has no railway in it. */
export async function loadRailPathFinder(file: string): Promise<RailPathFinder> {
  const network = await buildRailNetwork(readOplWays(file));
  if (network.tracks.length === 0) throw new Error(`No railway in ${file}`);
  return createRailPathFinder(network);
}
