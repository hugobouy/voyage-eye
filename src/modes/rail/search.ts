import { distance } from '../../core/distance.ts';
import type { LngLat } from '../../core/journey.ts';
import { turnAngle } from './geometry.ts';
import { MinHeap } from './min-heap.ts';
import {
  arrivalHeading,
  departureHeading,
  endNode,
  nodeAt,
  opposite,
  type RailNetwork,
  type Run,
  rowOf,
  trackOf,
} from './network.ts';

/**
 * Metres. Station coordinates do not say which track a train used, and a large station is several hundred
 * metres long. So a station is any track in this radius, and the search picks the one that suits the journey.
 *
 * Only the nodes of the network are tested, and they are up to 500 m apart along a track. So a track more than
 * about 430 m away can be missed, and on plain line a path can start up to about 250 m from the station.
 */
const AREA_RADIUS = 500;

/**
 * Metres. To reverse, a train may first have to pull out of the station, as far as the points that lead to its next
 * line. At Alcázar de San Juan they are 537 m away.
 */
const TURNING_RADIUS = 1000;

/**
 * Seconds per metre between the point and the node used. Prefers close tracks when several suit the journey.
 *
 * It also has to be worth driving up to the point. Where a train reverses, each metre closer is driven twice and
 * costs 2 / speed: at 0.4 the train goes all the way to the buffers on any track faster than 5 m/s (18 km/h).
 * On slower tracks it still turns back early.
 */
const AREA_COST = 0.4;

/** Degrees. Tracks also meet at crossings and in sharp switch angles, which a train cannot turn through. */
const MAX_TURN = 60;

/** Seconds. High enough that a train only reverses where going straight on would be a long detour. */
const REVERSAL_COST = 600;

const NONE = -1;

export interface Waypoint {
  /** Nodes that count as being at this point, with the cost in seconds of using each. */
  area: Map<number, number>;
  /** The same, but further away: nodes only used to reverse. Missing where the train passes without stopping. */
  turningArea?: Map<number, number>;
}

export interface FoundRuns {
  /** The node where the first run begins. */
  start: number;
  /** Empty if all waypoints are in the same place. */
  runs: Run[];
  /** For each waypoint, how many of the runs the train has done when it is there. */
  runsDone: number[];
}

export type SearchResult = FoundRuns | { failedLeg: number };

/**
 * Where a train is and which way it can go, as a number so that it can index arrays. Either the run it has just
 * travelled, or a run it is waiting to start (see `waitingFor`): at the first waypoint, or after reversing.
 */
type State = number;

/** The search between two consecutive waypoints. */
interface Leg {
  /** States in the area of the second waypoint, with their cost. */
  arrivals: Map<State, number>;
  /** The same for its turning area. */
  turns: Map<State, number>;
  /** For each state reached by moving in this leg, the one before it. NONE for the others. */
  previous: Int32Array;
}

/** The states a leg can start from. */
interface Departures {
  costs: Map<State, number>;
  /** For trains that reversed at the waypoint, the state in which they arrived. */
  reversedFrom: Map<State, State>;
}

export function nodesNear(network: RailNetwork, position: LngLat): Map<number, number> {
  return nodesBetween(network, position, -1, AREA_RADIUS);
}

export function turningNodesNear(network: RailNetwork, position: LngLat): Map<number, number> {
  return nodesBetween(network, position, AREA_RADIUS, TURNING_RADIUS);
}

function nodesBetween(network: RailNetwork, position: LngLat, above: number, max: number): Map<number, number> {
  const near = new Map<number, number>();
  const row = rowOf(position);
  // A row is wider than both radii, so the nodes can only be in this one and its two neighbours.
  for (const nearbyRow of [row - 1, row, row + 1]) {
    for (const index of network.rows.get(nearbyRow) ?? []) {
      const metres = distance(position, nodeAt(network, index).position);
      if (metres > above && metres <= max) near.set(index, metres * AREA_COST);
    }
  }
  return near;
}

/**
 * Finds the fastest runs through all waypoints, in order. `failedLeg` is the index of the first waypoint from
 * which the next one cannot be reached.
 *
 * Legs are not independent: each one starts from every track the previous one reached, with its cost so far.
 * The track used at a station is therefore chosen for the journey as a whole.
 */
export function findRuns(network: RailNetwork, waypoints: Waypoint[]): SearchResult {
  const legs: { leg: Leg; departures: Departures }[] = [];
  let departures = startFrom(network, waypoints[0]);
  for (const waypoint of waypoints.slice(1)) {
    const leg = searchLeg(network, departures.costs, waypoint);
    if (leg.arrivals.size === 0) return { failedLeg: legs.length };
    legs.push({ leg, departures });
    departures = continueFrom(network, leg, waypoint);
  }

  // Walk back from the cheapest last arrival to the first departure. A leg adds no run when its second waypoint
  // was reached without moving.
  const runs: Run[] = [];
  const runsLeft = [0];
  let state = cheapest(legs.at(-1)?.leg.arrivals ?? departures.costs);
  for (const { leg, departures: origin } of legs.toReversed()) {
    for (let before = leg.previous[state] ?? NONE; before !== NONE; before = leg.previous[state] ?? NONE) {
      runs.push(state);
      state = before;
    }
    state = origin.reversedFrom.get(state) ?? state;
    runsLeft.push(runs.length);
  }
  return {
    start: currentNode(network, state),
    runs: runs.reverse(),
    runsDone: runsLeft.reverse().map((left) => runs.length - left),
  };
}

/** A train can leave the first waypoint in any direction. */
function startFrom(network: RailNetwork, waypoint: Waypoint | undefined): Departures {
  const costs = new Map<State, number>();
  for (const [node, cost] of waypoint?.area ?? []) {
    for (const run of nodeAt(network, node).departures) costs.set(waitingFor(network, run), cost);
  }
  return { costs, reversedFrom: new Map() };
}

/** A train leaves any other waypoint as it arrived or, at a stop, back the way it came at a high cost. */
function continueFrom(network: RailNetwork, { arrivals, turns }: Leg, { turningArea }: Waypoint): Departures {
  const costs = new Map(arrivals);
  const reversedFrom = new Map<State, State>();
  if (turningArea) {
    for (const [arrival, arrivalCost] of [...arrivals, ...turns]) {
      if (isWaiting(network, arrival)) continue; // It has not moved, so there is no way back.
      const reversed = waitingFor(network, opposite(arrival));
      const cost = arrivalCost + REVERSAL_COST;
      if (cost >= (costs.get(reversed) ?? Number.POSITIVE_INFINITY)) continue;
      costs.set(reversed, cost);
      reversedFrom.set(reversed, arrival);
    }
  }
  return { costs, reversedFrom };
}

/**
 * Dijkstra's algorithm on travel time. It works on runs, not nodes, because turns depend on the direction.
 *
 * It explores everything that can be reached instead of ending at the first arrival, because that one may be on a
 * track that does not lead to the next waypoint.
 */
function searchLeg(network: RailNetwork, departures: Map<State, number>, target: Waypoint): Leg {
  const costs = new Float64Array(stateCount(network)).fill(Number.POSITIVE_INFINITY);
  const previous = new Int32Array(stateCount(network)).fill(NONE);
  const costOf = (state: State) => costs[state] as number;
  const queue = new MinHeap();
  for (const [state, cost] of departures) {
    costs[state] = cost;
    queue.push(cost, state);
  }

  const arrivals = new Map<State, number>();
  const turns = new Map<State, number>();
  for (let entry = queue.pop(); entry; entry = queue.pop()) {
    const { cost, value: state } = entry;
    if (cost > costOf(state)) continue; // A cheaper way to this state was found after it was queued.

    // A departure can count as an arrival, when both waypoints are close together.
    const node = currentNode(network, state);
    const areaCost = target.area.get(node);
    if (areaCost !== undefined) arrivals.set(state, cost + areaCost);
    const turningCost = target.turningArea?.get(node);
    if (turningCost !== undefined) turns.set(state, cost + turningCost);

    for (const next of nextRuns(network, state)) {
      const nextCost = cost + trackOf(network, next).duration;
      if (nextCost >= costOf(next)) continue;
      costs[next] = nextCost;
      previous[next] = state;
      queue.push(nextCost, next);
    }
  }
  return { arrivals, turns, previous };
}

function cheapest(costs: Map<State, number>): State {
  let best: State = NONE;
  let bestCost = Number.POSITIVE_INFINITY;
  for (const [state, cost] of costs) {
    if (cost >= bestCost) continue;
    best = state;
    bestCost = cost;
  }
  return best;
}

// States below the number of runs are runs just travelled, those above are runs waited for.

function runCount(network: RailNetwork): number {
  return network.tracks.length * 2;
}

function stateCount(network: RailNetwork): number {
  return runCount(network) * 2;
}

function waitingFor(network: RailNetwork, run: Run): State {
  return runCount(network) + run;
}

function isWaiting(network: RailNetwork, state: State): boolean {
  return state >= runCount(network);
}

function currentNode(network: RailNetwork, state: State): number {
  // The start of a run is the end of the opposite one.
  return endNode(network, isWaiting(network, state) ? opposite(state - runCount(network)) : state);
}

/** Runs a train can take from this state without reversing. */
function nextRuns(network: RailNetwork, state: State): Run[] {
  if (isWaiting(network, state)) return [state - runCount(network)];
  const direction = arrivalHeading(network, state);
  return nodeAt(network, endNode(network, state)).departures.filter(
    (next) => next !== opposite(state) && turnAngle(direction, departureHeading(network, next)) <= MAX_TURN,
  );
}
