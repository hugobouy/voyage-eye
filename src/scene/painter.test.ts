import { beforeAll, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FORMAT } from '../core/format.ts';
import type { Leg, LngLat, Mode } from '../core/journey.ts';
import { VIDEO_TEXTS } from '../core/video.ts';
import { finalView, viewAt } from './camera.ts';
import { ICONS } from './icons.ts';
import type { Town } from './labels.ts';
import type { Grounds } from './looks.ts';
import { type Point, toWorld } from './mercator.ts';
import { createPainter } from './painter.ts';
import type { VideoLeg, VideoProject } from './project.ts';
import { CREDIT, MADE_WITH } from './texts.ts';
import { createTrip } from './trip.ts';

vi.mock('./fonts.ts', () => ({ fontOf: () => '' }));

class FakePath {
  readonly data: string;
  constructor(data: string) {
    this.data = data;
  }
}
beforeAll(() => {
  vi.stubGlobal('Path2D', FakePath);
  return () => vi.unstubAllGlobals();
});

const ride = (mode: Mode, serviceName: string, from: LngLat, to: LngLat): VideoLeg => {
  const leg: Leg = {
    mode,
    serviceName,
    serviceDate: '2026-12-17',
    calls: [from, to].map((position) => ({
      station: { id: `${position}`, name: `Stop ${position}`, position, timeZone: 'Europe/Paris' },
    })),
    provenance: { kind: 'manual', sourceId: 'manual' },
  };
  const isIndicative = mode !== 'rail';
  return { leg, path: { line: [from, to], distance: 200_000, passes: [0, 1], ...(isIndicative && { isIndicative }) } };
};
const project: VideoProject = {
  legs: [ride('rail', 'Train 1', [0, 45], [3, 45]), ride('bus', 'Bus 2', [3.5, 45], [6, 45])],
  from: 'A',
  to: 'B',
  look: 'atlas',
  length: 'normal',
  hiddenTexts: [],
  format: DEFAULT_FORMAT,
};
const GROUNDS = { plain: 'plain', withCities: 'withCities' } as unknown as Grounds;
const trip = createTrip(project.legs.map(({ path }) => path));

/** What is visible on a frame: texts, icons, and the dashes of each line. */
function drawnAt(seconds: number, towns: Town[] = [], shown = project) {
  const texts: string[] = [];
  const places: Point[] = [];
  const icons: string[] = [];
  const outlined: unknown[] = [];
  const lines: boolean[] = [];
  let dashes: number[] = [];
  let hasLine = false;
  const known: Record<string, unknown> = {
    globalAlpha: 1,
    createLinearGradient: () => ({ addColorStop() {} }),
    setLineDash: (pattern: number[]) => {
      dashes = pattern;
    },
    beginPath: () => {
      hasLine = false;
    },
    lineTo: () => {
      hasLine = true;
    },
    stroke: () => hasLine && lines.push(dashes.length > 0),
    fill: (icon?: FakePath) => icon && (known.globalAlpha as number) > 0 && icons.push(icon.data),
    strokeText: (text: string) => outlined.push([text, known.strokeStyle]),
    fillText: (text: string, x: number, y: number) => {
      if (known.globalAlpha === 0) return;
      texts.push(text);
      places.push({ x, y });
    },
  };
  const context = new Proxy(known, { get: (target, key: string) => target[key] ?? (() => {}) });
  const last = finalView(trip);
  const paint = createPainter(shown, trip, last, towns, (text, { size }) => (text.length * size) / 2);
  const frame = Math.round(seconds * 60);
  paint(context as unknown as CanvasRenderingContext2D, frame, viewAt(trip, frame), GROUNDS);
  return { texts, places, icons, lines, outlined };
}

describe('a journey by train, then by bus', () => {
  const [first, second] = trip.spans as [{ start: number; end: number }, { start: number; end: number }];

  it('shows the train on the first leg, and the whole way ahead', () => {
    const { texts, icons, lines } = drawnAt((first.start + first.end) / 2);
    expect(texts).toContain('Train 1');
    expect(texts).not.toContain('Bus 2');
    expect(texts).toContain('About 100 km');
    expect(icons).toEqual([ICONS.rail]);
    // Both ahead, then what is travelled: only the bus is dashed.
    expect(lines).toEqual([false, true, false]);
  });

  it('still shows the train while crossing to the bus', () => {
    const { icons, lines } = drawnAt(first.end + 0.01);
    expect(icons).toEqual([ICONS.rail]);
    expect(lines).toEqual([false, true, false]);
  });

  it('never shows two trains at once, and keeps the date', () => {
    for (let seconds = first.end; seconds < second.start + 0.3; seconds += 1 / 60) {
      const { texts, icons } = drawnAt(seconds);
      expect(texts.filter((text) => text === 'Train 1' || text === 'Bus 2').length).toBeLessThan(2);
      expect(texts.filter((text) => text === '17 December 2026')).toHaveLength(1);
      expect(icons.length).toBeLessThan(2);
    }
  });

  it('writes the date and the distance as the project says', () => {
    const { texts } = drawnAt(trip.seconds - 1 / 60, [], {
      ...project,
      format: { date: 'month-first', distance: 'mi' },
    });
    expect(texts).toContain('December 17, 2026');
    expect(texts).toContain('About 249 mi');
  });

  it('shows the bus on the second leg, and both lines at the end', () => {
    const { texts, icons, lines } = drawnAt(trip.seconds - 1 / 60);
    expect(texts).toContain('Bus 2');
    expect(texts).not.toContain('Train 1');
    expect(texts).toContain('About 400 km');
    expect(icons).toEqual([ICONS.bus]);
    expect(lines).toEqual([false, true, false, true]);
  });
});

describe('hidden texts', () => {
  it('are not drawn, but the credit of the map always is', () => {
    const { texts } = drawnAt(trip.seconds - 1 / 60, [], { ...project, hiddenTexts: [...VIDEO_TEXTS] });
    expect(texts).toEqual(['A', 'Stop 3,45', 'Stop 3.5,45', 'B', 'A', 'to B', CREDIT]);
  });

  it.each([
    ['date', '17 December 2026'],
    ['train', 'Bus 2'],
    ['distance', 'About 400 km'],
    ['made-with', MADE_WITH],
  ] as const)('leave the others: %s', (hidden, text) => {
    const all = drawnAt(trip.seconds - 1 / 60).texts;
    const { texts } = drawnAt(trip.seconds - 1 / 60, [], { ...project, hiddenTexts: [hidden] });
    expect(all).toContain(text);
    expect(texts).toEqual(all.filter((other) => other !== text));
  });
});

it('gives every text but the title an outline of the ground it needs', () => {
  const outlinedIn = (look: VideoProject['look']) => drawnAt(trip.seconds - 1 / 60, [], { ...project, look }).outlined;
  const column = ['17 December 2026', 'Bus 2', 'About 400 km', CREDIT, MADE_WITH];
  // Names of stops are clear over a city, the others are not in this look.
  expect(outlinedIn('blueprint')).toEqual([
    ...['A', 'Stop 3,45', 'Stop 3.5,45', 'B'].map((text) => [text, 'withCities']),
    ...column.map((text) => [text, 'plain']),
  ]);
});

it('draws the same frame twice in the same way, whatever was drawn between', () => {
  const towns: Town[] = [{ name: 'T', localName: 'T', position: toWorld([2, 44]), isCity: true, rank: 1 }];
  const chosen: VideoProject = { ...project, look: 'night', routeColour: 'mint', length: 'short' };
  const shortTrip = createTrip(
    chosen.legs.map(({ path }) => path),
    chosen.length,
  );
  const last = finalView(shortTrip);
  const painter = () => createPainter(chosen, shortTrip, last, towns, (text, { size }) => (text.length * size) / 2);

  /** Everything the painter asks of the canvas, in order. */
  function callsOf(paint: ReturnType<typeof painter>, frame: number) {
    const calls: unknown[] = [];
    const values: Record<string, unknown> = {
      createLinearGradient: (...args: unknown[]) => {
        calls.push(['createLinearGradient', ...args]);
        return { addColorStop: (...stop: unknown[]) => calls.push(['addColorStop', ...stop]) };
      },
    };
    const context = new Proxy(values, {
      get: (target, key: string) => target[key] ?? ((...args: unknown[]) => calls.push([key, ...args])),
      set: (target, key: string, value) => {
        calls.push([key, value]);
        target[key] = value;
        return true;
      },
    });
    paint(context as unknown as CanvasRenderingContext2D, frame, viewAt(shortTrip, frame), GROUNDS);
    // As plain values: a gradient is a new object each time.
    return JSON.stringify(calls);
  }

  const paint = painter();
  for (const frame of [0, 130, 225, 449]) {
    const first = callsOf(paint, frame);
    callsOf(paint, 300);
    expect(JSON.parse(first).length).toBeGreaterThan(50);
    expect(callsOf(paint, frame)).toEqual(first);
    expect(callsOf(painter(), frame)).toEqual(first);
  }
});

it('never writes a town over the credit of the map, or over the line above it', () => {
  const towns = Array.from({ length: 200 }, (_, i): Town => {
    const position = toWorld([-2 + (i % 20) / 2, 42 + Math.floor(i / 20) / 4]);
    return { name: `Town ${i}`, localName: `Town ${i}`, position, isCity: true, rank: i };
  });
  let written = 0;
  for (let seconds = 0; seconds < trip.seconds; seconds += 0.1) {
    const { texts, places } = drawnAt(seconds, towns);
    const credit = places[texts.indexOf(CREDIT)] as Point;
    const madeWith = places[texts.indexOf(MADE_WITH)] as Point;
    expect(madeWith.y).toBeLessThan(credit.y - 24);
    // Every character is half as wide as its size: 24 for the credit, 30 for a town, which is centred.
    const right = credit.x + CREDIT.length * 12;
    texts.forEach((text, index) => {
      if (!text.startsWith('Town')) return;
      const { x, y } = places[index] as Point;
      const isOver = x - text.length * 7.5 < right && y - 30 < credit.y && y > madeWith.y - 24;
      expect(isOver, `${text} at ${seconds} s`).toBe(false);
      written++;
    });
  }
  expect(written).toBeGreaterThan(100);
});
