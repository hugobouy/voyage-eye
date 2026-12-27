import type { LngLat } from '../../core/journey.ts';
import { heading, lineLength, splitLine } from './geometry.ts';
import { type Tags, trackGauges, trackSpeed } from './track-rules.ts';

/** An OpenStreetMap way. Ways are connected where they share a node id. */
export interface Way {
  tags: Tags;
  nodes: WayNode[];
}

export interface WayNode {
  id: number;
  position: LngLat;
  /** True at the installations where trains such as the Alvia change gauge. */
  changesGauge?: boolean;
}

/** A piece of track between two nodes of the network. */
export interface Track {
  from: number;
  to: number;
  line: LngLat[];
  /** Metres. */
  length: number;
  /** Seconds at full speed. */
  duration: number;
  /** Degrees, when travelling from `from` to `to`. */
  startHeading: number;
  endHeading: number;
}

/**
 * A track travelled in one direction, as a number so that searches can index arrays with it:
 * `2 * track` is forwards, `2 * track + 1` is backwards.
 */
export type Run = number;

export interface NetworkNode {
  position: LngLat;
  /** Runs that start here. */
  departures: Run[];
}

export interface RailNetwork {
  tracks: Track[];
  nodes: NetworkNode[];
  /** Nodes grouped by latitude, to find those near a point without going over the whole network. See `rowOf`. */
  rows: Map<number, number[]>;
}

/**
 * Metres. A station or via point is found through the nodes near it (see `nodesNear`), but the map can have
 * several kilometres of plain line without a junction. Cutting long tracks puts a node near every point.
 */
const MAX_TRACK_LENGTH = 500;

/** Building takes over a second. The server must answer other requests meanwhile, so it pauses after so many ways. */
const WAYS_BEFORE_PAUSE = 10_000;

/**
 * Keeps the ways trains can use and cuts them into tracks.
 *
 * Each gauge has its own tracks and nodes, even where they share a way. So a train can only pass from one gauge to the
 * other at a gauge changer, the one place where both use the same node.
 */
export async function buildRailNetwork(ways: Iterable<Way> | AsyncIterable<Way>): Promise<RailNetwork> {
  const kept: { speed: number; nodes: WayNode[] }[] = [];
  const waysAtNode = new Map<number, number>();
  for await (const way of ways) {
    if (way.nodes.length < 2) continue;
    for (const gauge of trackGauges(way.tags)) {
      const nodes = gauge === 'iberian' ? way.nodes.map(iberianNode) : way.nodes;
      kept.push({ speed: trackSpeed(way.tags), nodes });
      for (const { id } of nodes) waysAtNode.set(id, (waysAtNode.get(id) ?? 0) + 1);
    }
  }

  const network: RailNetwork = { tracks: [], nodes: [], rows: new Map() };
  const nodeIndex = new Map<number, number>();
  const indexOf = ({ id, position }: WayNode) => {
    const index = nodeIndex.get(id) ?? addNode(network, position);
    nodeIndex.set(id, index);
    return index;
  };

  for (const [wayIndex, { speed, nodes }] of kept.entries()) {
    if (wayIndex % WAYS_BEFORE_PAUSE === 0) await new Promise((resolve) => setTimeout(resolve));
    let start = 0;
    nodes.forEach((node, i) => {
      const isCut = i === nodes.length - 1 || (waysAtNode.get(node.id) ?? 0) > 1;
      if (i === 0 || !isCut) return;
      const piece = nodes.slice(start, i + 1);
      const line = piece.map(({ position }) => position);
      addTracks(network, indexOf(piece[0] as WayNode), indexOf(node), line, speed);
      start = i;
    });
  }
  return network;
}

/** OpenStreetMap ids are positive, so negative ones are free. */
function iberianNode(node: WayNode): WayNode {
  return node.changesGauge ? node : { id: -node.id, position: node.position };
}

function addNode(network: RailNetwork, position: LngLat): number {
  const index = network.nodes.push({ position, departures: [] }) - 1;
  const row = network.rows.get(rowOf(position));
  if (row) row.push(index);
  else network.rows.set(rowOf(position), [index]);
  return index;
}

/** A row is a hundredth of a degree of latitude, about 1.1 km. */
export function rowOf([, latitude]: LngLat): number {
  return Math.floor(latitude * 100);
}

function addTracks(network: RailNetwork, from: number, to: number, line: LngLat[], speed: number): void {
  const parts = splitLine(line, MAX_TRACK_LENGTH);
  let start = from;
  parts.forEach((part, i) => {
    const end = i === parts.length - 1 ? to : addNode(network, part.at(-1) as LngLat);
    addTrack(network, start, end, part, speed);
    start = end;
  });
}

function addTrack(network: RailNetwork, from: number, to: number, line: LngLat[], speed: number): void {
  const length = lineLength(line);
  const forwards: Run = 2 * network.tracks.length;
  network.tracks.push({
    from,
    to,
    line,
    length,
    duration: length / (speed / 3.6),
    startHeading: heading(line[0] as LngLat, line[1] as LngLat),
    endHeading: heading(line.at(-2) as LngLat, line.at(-1) as LngLat),
  });
  nodeAt(network, from).departures.push(forwards);
  nodeAt(network, to).departures.push(opposite(forwards));
}

export function nodeAt(network: RailNetwork, index: number): NetworkNode {
  return network.nodes[index] as NetworkNode;
}

export function trackOf(network: RailNetwork, run: Run): Track {
  return network.tracks[run >> 1] as Track;
}

export function opposite(run: Run): Run {
  return run ^ 1;
}

export function isBackwards(run: Run): boolean {
  return (run & 1) === 1;
}

export function endNode(network: RailNetwork, run: Run): number {
  const track = trackOf(network, run);
  return isBackwards(run) ? track.from : track.to;
}

export function departureHeading(network: RailNetwork, run: Run): number {
  const track = trackOf(network, run);
  return isBackwards(run) ? track.endHeading + 180 : track.startHeading;
}

export function arrivalHeading(network: RailNetwork, run: Run): number {
  const track = trackOf(network, run);
  return isBackwards(run) ? track.startHeading + 180 : track.endHeading;
}
