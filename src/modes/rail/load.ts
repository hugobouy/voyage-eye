import { buildRailNetwork } from './network.ts';
import { readOplWays } from './opl.ts';
import { createRailPathFinder, type RailPathFinder } from './path-finder.ts';

/** Reads the file written by scripts/rail-network.sh. Rejects when it is missing or has no railway in it. */
export async function loadRailPathFinder(file: string): Promise<RailPathFinder> {
  const network = await buildRailNetwork(readOplWays(file));
  if (network.tracks.length === 0) throw new Error(`No railway in ${file}`);
  return createRailPathFinder(network);
}
