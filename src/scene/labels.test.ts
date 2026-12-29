import { describe, expect, it } from 'vitest';
import {
  besideColumn,
  chooseTowns,
  clearOfCredit,
  type Label,
  placeStops,
  type Stop,
  screenBox,
  type Town,
  VEHICLE_RADIUS,
} from './labels.ts';
import { type Box, type Point, toScreen, type View } from './mercator.ts';
import type { Measure } from './text-wrap.ts';

const measure: Measure = (text, { size }) => (text.length * size) / 2;
const finalView: View = { centre: { x: 0.5, y: 0.5 }, zoom: 6 };
/** The world position shown at a place on the screen in the final view. */
const at = (x: number, y: number): Point => ({ x: 0.5 + (x - 960) / 2 ** 15, y: 0.5 + (y - 540) / 2 ** 15 });
const route = [at(1300, 900), at(1300, 500), at(1300, 200)];
const credit: Box = { left: 110, top: 950, right: 740, bottom: 980 };
const surroundings = { finalView, lines: [route], columnRight: 600, credit, measure };
const stop = (name: string, position: Point, isEnd = false): Stop => ({ name, position, isEnd });
const town = (name: string, position: Point, rank = 1): Town => ({
  name,
  localName: name,
  position,
  isCity: true,
  rank,
});

const boxIn = (view: View, { box, position }: Label): Box => screenBox(box, toScreen(view, position));
const overlap = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const ends = [stop('Marseille', at(1300, 900), true), stop('Paris', at(1300, 200), true)];

describe('placeStops', () => {
  it('names a stop beside the route', () => {
    const [departure] = placeStops(ends, surroundings);
    expect(departure?.lines).toEqual(['Marseille']);
    expect(boxIn(finalView, departure as Label).left).toBeGreaterThan(1300);
  });

  it('leaves out the name of a stop on the way when there is no room', () => {
    const crowd = [500, 502, 504, 506].map((y, index) => stop(`Stop ${index}`, at(1300, y)));
    const labels = placeStops([ends[0] as Stop, ...crowd, ends[1] as Stop], surroundings);
    expect(labels.at(0)).not.toBeNull();
    expect(labels.at(-1)).not.toBeNull();
    expect(labels).toContain(null);
  });

  it('names a change before the stops around it', () => {
    const crowd = [500, 502, 504].map((y, index) => stop(`Stop ${index}`, at(1300, y)));
    const change = { ...stop('Change', at(1300, 506)), isChange: true };
    const labels = placeStops([ends[0] as Stop, ...crowd, change, ends[1] as Stop], surroundings);
    expect(labels[4]?.lines).toEqual(['Change']);
    expect(labels).toContain(null);
  });

  it('gives one name to a journey that ends where it began', () => {
    const position = at(1300, 500);
    const labels = placeStops([stop('Lens', position, true), stop('Lens', position, true)], surroundings);
    expect(labels.filter((label) => label !== null)).toHaveLength(1);
  });
});

describe('chooseTowns', () => {
  const choose = (towns: Town[], stopNames: string[] = [], labels: Label[] = []) =>
    chooseTowns(towns, stopNames, labels, surroundings).map(({ lines }) => lines[0]);

  it('prefers the most important town, in whatever order the tiles arrive', () => {
    const towns = [town('Small', at(1000, 500), 9), town('Large', at(1010, 505), 2)];
    expect(choose(towns)).toEqual(['Large']);
    expect(choose(towns.reverse())).toEqual(['Large']);
  });

  it('leaves out towns on the route, under the texts, at the edge, or named twice by the tiles', () => {
    const towns = [
      town('Route', at(1300, 600)),
      town('Texts', at(500, 600)),
      town('Edge', at(1910, 600)),
      town('Twice', at(1000, 600)),
      town('Twice', at(1000, 600)),
    ];
    expect(choose(towns)).toEqual(['Twice']);
  });

  it('does not repeat the town of a stop, in English or in its own language', () => {
    const towns = [
      { ...town('Milan', at(1000, 300)), localName: 'Milano' },
      town('Orléans', at(1000, 500)),
      town('Nice', at(1000, 700)),
    ];
    expect(choose(towns, ['Milano Centrale', 'Gare d’ORLEANS', 'Venice'])).toEqual(['Nice']);
  });

  it('keeps names apart in closer views', () => {
    const stops = placeStops(ends, surroundings).filter((label) => label !== null);
    const grid = Array.from({ length: 200 }, (_, i) =>
      town(`Town ${i}`, at(700 + ((i * 97) % 1200), 40 + ((i * 61) % 1000)), i),
    );
    const labels = [...stops, ...chooseTowns(grid, [], stops, surroundings)];
    expect(labels.length).toBeGreaterThan(6);
    for (const zoom of [6, 6.3, 7, 8, 9]) {
      const boxes = labels.map((label) => boxIn({ ...finalView, zoom }, label));
      boxes.forEach((a, i) => {
        for (const b of boxes.slice(i + 1)) expect(overlap(a, b)).toBe(false);
      });
    }
  });
});

describe('room for the icon at both ends', () => {
  const [departure, arrival] = [at(1800, 540), at(1000, 540)];
  const line = { ...surroundings, lines: [[departure, arrival]] };
  const lineEnds = [stop('Holyhead', departure, true), stop('Dublin', arrival, true)] as const;
  const iconAt = (dot: Point): Box =>
    screenBox({ left: -34, top: -34, right: 34, bottom: 34 }, toScreen(finalView, dot));

  it('leaves out a town whose name the icon would cover', () => {
    const towns = [town('First', at(1790, 600)), town('Last', at(1010, 600)), town('Clear', at(1010, 660))];
    expect(chooseTowns(towns, [], [], line).map(({ lines }) => lines[0])).toEqual(['Clear']);
  });

  it('moves the name of a stop on the way', () => {
    const label = placeStops([lineEnds[0], stop('Howth', at(1060, 540)), lineEnds[1]], line)[1] as Label;
    expect(overlap(boxIn(finalView, label), iconAt(arrival))).toBe(false);
  });

  it('keeps the names of the ends clear of the icon on its way', () => {
    // As by ferry from Nice to Bastia: beside the dot, the line is clear of the name, but the icon is not.
    const [from, to] = [at(780, 200), at(1800, 840)];
    const labels = placeStops([stop('Nice Port', from, true), stop('Bastia Port', to, true)], {
      ...surroundings,
      lines: [[from, to]],
    });
    for (const label of labels) {
      for (let share = 0; share <= 1; share += 0.002) {
        const place = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
        const { x, y } = toScreen(finalView, place);
        const { left, top, right, bottom } = boxIn(finalView, label as Label);
        // The letters are a little lower than the box.
        const gap = Math.hypot(Math.max(left - x, x - right, 0), Math.max(top + 8 - y, y - bottom + 8, 0));
        expect(gap).toBeGreaterThan(VEHICLE_RADIUS);
      }
    }
  });

  it('moves the name of the other end', () => {
    const [from, to] = [at(1000, 540), at(1080, 540)];
    const loop = { ...surroundings, lines: [[from, at(1000, 800), at(1080, 800), to]] };
    const label = placeStops([stop('Holyhead Port', from, true), stop('Dublin', to, true)], loop)[0] as Label;
    expect(overlap(boxIn(finalView, label), iconAt(to))).toBe(false);
  });
});

it('keeps the name of a change clear of the icon at the next change', () => {
  // As at Nice and Ventimiglia: the second change is under the usual place of the first name.
  const [change, next] = [at(1300, 500), at(1330, 500)];
  const lines = [
    [at(1300, 900), change],
    [change, next],
    [next, at(1330, 200)],
  ];
  const stops = [
    stop('Marseille', at(1300, 900), true),
    { ...stop('Nice', change), isChange: true },
    { ...stop('Menton', next), isChange: true },
    stop('Paris', at(1330, 200), true),
  ];
  const labels = placeStops(stops, { ...surroundings, lines, changes: [change, next] });
  const iconAt = (dot: Point) => screenBox({ left: -34, top: -34, right: 34, bottom: 34 }, toScreen(finalView, dot));
  expect(overlap(boxIn(finalView, labels[1] as Label), iconAt(next))).toBe(false);
  expect(overlap(boxIn(finalView, labels[2] as Label), iconAt(change))).toBe(false);
});

it('hides names before they touch the texts', () => {
  expect(besideColumn(600, 600)).toBe(0);
  expect(besideColumn(650, 600)).toBeGreaterThan(0);
  expect(besideColumn(700, 600)).toBe(1);
});

describe('the credit of the map', () => {
  const near = { ...surroundings, columnRight: 400 };

  it('hides a name before it reaches the credit, from the side and from above', () => {
    const name = (left: number, top: number): Box => ({ left, top, right: left + 100, bottom: top + 30 });
    expect(clearOfCredit(name(700, 960), credit)).toBe(0);
    expect(clearOfCredit(name(750, 960), credit)).toBe(0);
    expect(clearOfCredit(name(770, 960), credit)).toBeGreaterThan(0);
    expect(clearOfCredit(name(800, 960), credit)).toBe(1);
    expect(clearOfCredit(name(600, 915), credit)).toBe(0);
    expect(clearOfCredit(name(600, 860), credit)).toBe(1);
  });

  it('is not next to a town in the final view', () => {
    const towns = [town('Cardiff', at(760, 975)), town('Bath', at(1040, 1020))];
    expect(chooseTowns(towns, [], [], near).map(({ lines }) => lines[0])).toEqual(['Bath']);
  });

  it('is not next to the name of an end in the final view', () => {
    // The route leaves to the right, so the name would go to the left.
    const [departure, arrival] = [at(806, 950), at(1600, 950)];
    const stops = [stop('Penzance', departure, true), stop('Dover', arrival, true)];
    const label = placeStops(stops, { ...near, lines: [[departure, arrival]] })[0] as Label;
    expect(clearOfCredit(boxIn(finalView, label), credit)).toBe(1);
  });
});

it('writes a long name in full, clear of the route', () => {
  // The route leaves to the right and then down, so only the space above it is free.
  const line = [at(1300, 900), at(1100, 160), at(965, 112)];
  const stops = [stop('Paris', at(1300, 900), true), stop('London St Pancras International', at(965, 112), true)];
  const label = placeStops(stops, { ...surroundings, lines: [line] })[1] as Label;
  expect(label.lines.join(' ')).toBe('London St Pancras International');
  expect(boxIn(finalView, label).bottom).toBeLessThan(112);
});
