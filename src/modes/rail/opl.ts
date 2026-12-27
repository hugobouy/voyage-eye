import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import type { Way, WayNode } from './network.ts';
import type { Tags } from './track-rules.ts';

// OPL is the text format written by osmium, one object per line: https://osmcode.org/opl-file-format/
// An object is a line of space-separated fields that start with a letter. Ways have the coordinates of their nodes, but
// not their tags, so the nodes that matter to us have lines of their own, before the ways:
//   n2 Trailway=gauge_conversion
//   w740 Tmaxspeed=45%20%mph,railway=rail Nn1x-1.81y52.57,n2x-1.82y52.58

export async function* readOplWays(file: string): AsyncGenerator<Way> {
  const gaugeChangers = new Set<number>();
  for await (const line of createInterface({ input: createReadStream(file) })) {
    const [, gaugeChanger] = /^n(\d+) Trailway=gauge_conversion$/.exec(line) ?? [];
    if (gaugeChanger) gaugeChangers.add(Number(gaugeChanger));
    const way = parseOplWay(line);
    if (!way) continue;
    for (const node of way.nodes) if (gaugeChangers.has(node.id)) node.changesGauge = true;
    yield way;
  }
}

/** Returns undefined for anything that is not a way. */
export function parseOplWay(line: string): Way | undefined {
  if (!line.startsWith('w')) return;
  const fields = line.split(' ');
  const field = (letter: string) => fields.find((text) => text.startsWith(letter))?.slice(1) ?? '';
  return { tags: parseTags(field('T')), nodes: parseNodes(field('N')) };
}

function parseTags(text: string): Tags {
  const tags: Tags = {};
  for (const tag of text.split(',')) {
    const [key = '', value = ''] = tag.split('=');
    tags[decode(key)] = decode(value);
  }
  return tags;
}

/** Nodes outside the extract have no coordinates and are left out. */
function parseNodes(text: string): WayNode[] {
  const nodes: WayNode[] = [];
  for (const node of text.split(',')) {
    const [, id, lng, lat] = node.match(/^n(\d+)x([-\d.]+)y([-\d.]+)$/) ?? [];
    if (id && lng && lat) nodes.push({ id: Number(id), position: [Number(lng), Number(lat)] });
  }
  return nodes;
}

/** Spaces, commas and other special characters are written as `%` + hexadecimal code point + `%`. */
function decode(text: string): string {
  return text.replace(/%([0-9a-f]+)%/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)));
}
