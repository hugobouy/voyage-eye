import { distance } from '../../core/distance.ts';
import type { Call, LngLat } from '../../core/journey.ts';
import type { FindPathOptions, Path, PathFinder, ViaPoint } from '../../core/path.ts';
import { smoothLine } from './curve.ts';

/** For journeys whose real route is not known, such as ferries and buses: a smooth line through calls and via points. */
export const indicativePathFinder: PathFinder = {
  async find(calls: Call[], { via = [] }: FindPathOptions = {}): Promise<Path> {
    const { line, passes } = smoothLine(positionsInOrder(calls, via));
    let metres = 0;
    line.forEach((point, i) => {
      const previous = line[i - 1];
      if (previous) metres += distance(previous, point);
    });
    return { line, distance: metres, passes, isIndicative: true };
  },
};

/** Calls with their via points in between. */
function positionsInOrder(calls: Call[], via: ViaPoint[]): LngLat[] {
  if (calls.length < 2) throw new RangeError('A path needs at least two calls');
  for (const { afterCall } of via) {
    if (!Number.isInteger(afterCall) || afterCall < 0 || afterCall > calls.length - 2) {
      throw new RangeError(`No pair of calls for a via point with afterCall ${afterCall}`);
    }
  }
  return calls.flatMap(({ station }, index) => [
    station.position,
    ...via.filter(({ afterCall }) => afterCall === index).map(({ position }) => position),
  ]);
}
