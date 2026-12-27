import type { Call, LngLat } from '../core/journey.ts';
import type { Path, ViaPoint } from '../core/path.ts';

/** The server refuses more. */
export const MAX_VIA_POINTS = 50;

/**
 * Via points with the line drawn for them. After an edit, `path.line` is out of date until the server has found the new
 * one, but `path.passes` always has one entry for each call and via point.
 */
export interface Route {
  via: ViaPoint[];
  path: Path | null;
}

/** Adds a via point at the place in the journey where the line passes nearest to it. */
export function addViaPoint(calls: Call[], { via, path }: Route, position: LngLat): Route {
  // All points in travel order. A call counts as "after" itself.
  const points: ViaPoint[] = calls.flatMap(({ station }, index) => [
    { position: station.position, afterCall: index },
    ...via.filter(({ afterCall }) => afterCall === index),
  ]);
  // Without a line, use straight ones between the points.
  const line = path?.line ?? points.map((point) => point.position);
  const passes = path?.passes ?? points.map((_, index) => index);

  const segment = nearestSegment(line, position);
  const lastPassed = passes.findLastIndex((pass) => pass <= segment);
  // Nothing can come after the last call.
  const previous = Math.min(lastPassed, points.length - 2);
  const afterCall = points[previous]?.afterCall ?? 0;
  const viaIndex = previous - afterCall;

  return {
    via: via.toSpliced(viaIndex, 0, { position, afterCall }),
    path: path && { ...path, passes: passes.toSpliced(previous + 1, 0, segment) },
  };
}

/** Keeps the place of the via point in the journey. */
export function moveViaPoint({ via, path }: Route, index: number, position: LngLat): Route {
  return { via: via.map((point, i) => (i === index ? { ...point, position } : point)), path };
}

export function removeViaPoint({ via, path }: Route, index: number): Route {
  const afterCall = via[index]?.afterCall;
  if (afterCall === undefined) return { via, path };
  // Before it: the calls up to `afterCall`, and the earlier via points.
  const pointIndex = afterCall + 1 + index;
  return { via: via.toSpliced(index, 1), path: path && { ...path, passes: path.passes.toSpliced(pointIndex, 1) } };
}

/** The index in `line` where the nearest segment starts. */
function nearestSegment(line: LngLat[], position: LngLat): number {
  // A degree of longitude is shorter than one of latitude. Enough to compare distances around one point.
  const scale = Math.cos((position[1] * Math.PI) / 180);
  const fromPosition = ([lng, lat]: LngLat) => [(lng - position[0]) * scale, lat - position[1]] as const;

  let nearest = 0;
  let shortest = Number.POSITIVE_INFINITY;
  line.slice(1).forEach((end, index) => {
    const [ax, ay] = fromPosition(line[index] ?? end);
    const [bx, by] = fromPosition(end);
    const [dx, dy] = [bx - ax, by - ay];
    const lengthSquared = dx * dx + dy * dy;
    const along = lengthSquared === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / lengthSquared));
    const distance = Math.hypot(ax + along * dx, ay + along * dy);
    if (distance < shortest) {
      shortest = distance;
      nearest = index;
    }
  });
  return nearest;
}
