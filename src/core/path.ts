import type { Call, LngLat } from './journey.ts';

export interface Path {
  /** In travel order. A single point if all calls are in the same place. */
  line: LngLat[];
  /** Metres. */
  distance: number;
  /**
   * For each call and via point, in travel order, the index in `line` where the traveller is there. Never decreases.
   * Via points come between their two calls.
   */
  passes: number[];
  /** The line only joins the points: the real route is not known. Missing when the line follows known tracks. */
  isIndicative?: boolean;
}

/** A point the path must pass between `calls[afterCall]` and the next call. */
export interface ViaPoint {
  position: LngLat;
  afterCall: number;
}

export interface FindPathOptions {
  /** Points with the same `afterCall` are passed in array order. */
  via?: ViaPoint[];
}

export interface PathFinder {
  /**
   * Rejects with `PathNotFoundError` when the map offers no path, and with `RangeError` when there are fewer
   * than two calls or a via point is not between two calls.
   */
  find(calls: Call[], options?: FindPathOptions): Promise<Path>;
}

/** Which of the given points a failure is about: `calls[index]` or `via[index]`. */
export interface PathPointRef {
  kind: 'call' | 'via';
  index: number;
}

export type PathFailure =
  { reason: 'no-track'; point: PathPointRef } | { reason: 'no-connection'; from: PathPointRef; to: PathPointRef };

export class PathNotFoundError extends Error {
  readonly failure: PathFailure;

  constructor(failure: PathFailure) {
    super(describe(failure));
    this.name = 'PathNotFoundError';
    this.failure = failure;
  }
}

function describe(failure: PathFailure): string {
  const name = (point: PathPointRef) => `${point.kind}[${point.index}]`;
  return failure.reason === 'no-track'
    ? `No track near ${name(failure.point)}`
    : `No connection from ${name(failure.from)} to ${name(failure.to)}`;
}
