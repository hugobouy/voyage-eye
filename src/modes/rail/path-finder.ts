import type { Call, LngLat } from '../../core/journey.ts';
import {
  type FindPathOptions,
  type Path,
  type PathFinder,
  PathNotFoundError,
  type PathPointRef,
  type ViaPoint,
} from '../../core/path.ts';
import { isBackwards, nodeAt, type RailNetwork, trackOf } from './network.ts';
import { type FoundRuns, findRuns, nodesNear, turningNodesNear } from './search.ts';

interface Point {
  ref: PathPointRef;
  position: LngLat;
}

export interface RailPathFinder extends PathFinder {
  /** False where `find` would fail with "no-track": no railway in our data within 500 m. */
  hasTrackNear(position: LngLat): boolean;
}

/** Finds the line a train follows on the given network. */
export function createRailPathFinder(network: RailNetwork): RailPathFinder {
  return {
    hasTrackNear: (position) => nodesNear(network, position).size > 0,

    async find(calls: Call[], { via = [] }: FindPathOptions = {}): Promise<Path> {
      const points = pointsInOrder(calls, via);
      const waypoints = points.map(({ ref, position }) => {
        const area = nodesNear(network, position);
        if (area.size === 0) throw new PathNotFoundError({ reason: 'no-track', point: ref });
        return { area, ...(ref.kind === 'call' && { turningArea: turningNodesNear(network, position) }) };
      });

      const result = findRuns(network, waypoints);
      if ('failedLeg' in result) {
        const from = points[result.failedLeg] as Point;
        const to = points[result.failedLeg + 1] as Point;
        throw new PathNotFoundError({ reason: 'no-connection', from: from.ref, to: to.ref });
      }
      return toPath(network, result);
    },
  };
}

/** Calls with their via points in between. */
function pointsInOrder(calls: Call[], via: ViaPoint[]): Point[] {
  if (calls.length < 2) throw new RangeError('A path needs at least two calls');
  for (const { afterCall } of via) {
    if (!Number.isInteger(afterCall) || afterCall < 0 || afterCall > calls.length - 2) {
      throw new RangeError(`No pair of calls for a via point with afterCall ${afterCall}`);
    }
  }
  const viaPoints = via.map(({ position, afterCall }, index) => ({
    ref: { kind: 'via' as const, index },
    position,
    afterCall,
  }));
  return calls.flatMap(({ station }, index) => [
    { ref: { kind: 'call' as const, index }, position: station.position },
    ...viaPoints.filter(({ afterCall }) => afterCall === index),
  ]);
}

function toPath(network: RailNetwork, { start, runs, runsDone }: FoundRuns): Path {
  const line: LngLat[] = [nodeAt(network, start).position];
  // The index in `line` where the train is after each number of runs.
  const indexAfter = [0];
  let distance = 0;
  for (const run of runs) {
    const track = trackOf(network, run);
    const points = isBackwards(run) ? track.line.toReversed() : track.line;
    // Each run starts where the previous one ended: do not repeat that point.
    line.push(...points.slice(1));
    indexAfter.push(line.length - 1);
    distance += track.length;
  }
  return { line, distance, passes: runsDone.map((count) => indexAfter[count] as number) };
}
