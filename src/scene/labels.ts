import { type Box, type Point, SCENE_HEIGHT, SCENE_WIDTH, toScreen, type View } from './mercator.ts';
import { type Measure, type TextStyle, wrap } from './text-wrap.ts';

// Names are placed once, in the final view, and keep their place next to their dot. A name counts as colliding when
// the box around it AND its dot does. Such boxes that are apart in the final view stay apart in closer ones: zooming
// in only moves the dots, and the route, further from each other.

const STOP_STYLE: TextStyle = { size: 40, weight: 600 };
const PASSED_STOP_STYLE: TextStyle = { size: 34, weight: 600 };
const TOWN_STYLE: TextStyle = { size: 30, weight: 400 };
/** In order of preference. A long name can be clear of the route on one line, or on several short ones. */
const LABEL_WIDTHS = [380, 240, Infinity];
/** Changes matter more than other stops, so for them it also tries one word per line. */
const CHANGE_WIDTHS = [...LABEL_WIDTHS, 120];
const LINE_HEIGHT = 1.1;
/**
 * Between the centre of a dot and its name, beside it and above or below it. At the ends there is room for the icon,
 * which stands on the departure at first and on the arrival at the end.
 */
const END_GAP = { x: 48, y: 31 };
const PASSED_STOP_GAP = { x: 26, y: 26 };
/** Of the moving dot with the icon. */
export const VEHICLE_RADIUS = 31;
/** Around the centre of the icon, with its edge and a little space. */
const ICON_ROOM = VEHICLE_RADIUS + 5;
/** A name is covered when the icon passes this close to its box, which is a little higher than the letters. */
const PASSING_ROOM = VEHICLE_RADIUS - 8;
const TOWN_GAP = 12;
/** Free space around the name of a town. */
const TOWN_PADDING = 14;
const MAX_TOWNS = 8;
const FRAME_MARGIN = 36;
/** How far from the text column names are fully visible. */
export const COLUMN_FADE = 100;
/** The same for the credit of the map. Less, because it stands closer to the final place of the route. */
const CREDIT_FADE = 50;

/**
 * How enlarged the final view is when a name is on screen: it should be clear of the route in all these views. The
 * departure is seen from the closest on, the others when the camera is almost at the end.
 */
const DEPARTURE_SCALES = [1, 2, 4, 6];
const OTHER_SCALES = [1, 1.4];

export interface Stop {
  name: string;
  /** World position. */
  position: Point;
  isEnd: boolean;
  /** Where the traveller changes from one leg to the next. */
  isChange?: boolean;
  /** How enlarged the final view is when the name appears, if it matters. */
  scale?: number;
}

export interface Town {
  /** In English if the map has it. */
  name: string;
  localName: string;
  position: Point;
  isCity: boolean;
  /** 1 is the most important. */
  rank: number;
}

export interface Label {
  lines: string[];
  style: TextStyle;
  position: Point;
  align: 'left' | 'center' | 'right';
  /** The text, in pixels from the dot. */
  box: Box;
}

/** What names must avoid. */
interface Surroundings {
  finalView: View;
  /** Names keep clear of these lines, in travel order. */
  lines: Point[][];
  /** Changes between legs, where the icon rests for a moment. */
  changes?: Point[];
  /** Where the text column ends. */
  columnRight: number;
  /** The credit of the map on the screen, with the line above it. */
  credit: Box;
  measure: Measure;
}

/** The label of each stop. Null for a stop on the way whose name has no room, and for a name already there. */
export function placeStops(stops: Stop[], surroundings: Surroundings): (Label | null)[] {
  const labels = new Map<Stop, Label>();
  // The departure and the arrival choose first, then the changes.
  for (const stop of [...stops].sort((a, b) => importance(b) - importance(a))) {
    // A journey can end where it began: one name is enough.
    if (stop.isEnd && [...labels.keys()].some((other) => isSamePlace(stop, other))) continue;
    const scales = stop === stops[0] ? DEPARTURE_SCALES : [...OTHER_SCALES, ...(stop.scale ? [stop.scale] : [])];
    const label = placeStop(stop, scales, [...labels.values()], surroundings);
    if (label) labels.set(stop, label);
  }
  return stops.map((stop) => labels.get(stop) ?? null);
}

const importance = ({ isEnd, isChange }: Stop): number => (isEnd ? 2 : isChange ? 1 : 0);

const isSamePlace = (a: Stop, b: Stop): boolean =>
  a.name === b.name && a.position.x === b.position.x && a.position.y === b.position.y;

function placeStop(
  stop: Stop,
  scales: number[],
  others: Label[],
  { finalView, lines: route, changes = [], columnRight, credit, measure }: Surroundings,
) {
  const style = stop.isEnd ? STOP_STYLE : PASSED_STOP_STYLE;
  const dot = toScreen(finalView, stop.position);
  const fromDot = route.map((line) =>
    line.map((point) => {
      const { x, y } = toScreen(finalView, point);
      return { x: x - dot.x, y: y - dot.y };
    }),
  );
  // An end keeps clear of its own icon with its gap.
  const icons = iconAreas(route, finalView).filter((icon) => !stop.isEnd || !contains(icon, dot));
  // The name of a change keeps clear of its own icon with its gap. A dot may be covered for a moment, but not a name.
  const rests = changes.filter((change) => change !== stop.position).map((change) => iconArea(change, finalView));
  const areas = others.map((other) => screenBox(withDot(other.box), toScreen(finalView, other.position)));

  let best: { label: Label; cost: number } | undefined;
  const candidates = (stop.isChange ? CHANGE_WIDTHS : LABEL_WIDTHS).flatMap((maxWidth): Label[] => {
    const { lines, isCut } = wrap(stop.name, style, maxWidth, measure);
    // On one line, no name is cut.
    if (isCut) return [];
    const width = Math.max(...lines.map((line) => measure(line, style)));
    const height = lines.length * style.size * LINE_HEIGHT;
    return placesAround(width, height, stop.isEnd || stop.isChange ? END_GAP : PASSED_STOP_GAP).map((place) => ({
      lines,
      style,
      position: stop.position,
      ...place,
    }));
  });
  for (const label of candidates) {
    const area = screenBox(withDot(label.box), dot);
    const name = screenBox(label.box, dot);
    const isBlocked =
      !isInFrame(area, columnRight) || isNearCredit(name, credit) || areas.some((other) => overlap(area, other));
    const isUnderIcon = icons.some((icon) => overlap(area, icon)) || rests.some((rest) => overlap(name, rest));
    const onRoute = scales.map((scale) => fromDot.reduce((sum, line) => sum + lengthInside(line, label.box, scale), 0));
    if (!stop.isEnd && (isBlocked || isUnderIcon || onRoute[0])) continue;
    // The ends always have a name, in the least bad place.
    // The icon is wider than the line, and covers an end's name for as long as this part of the line takes.
    const nearName = grow(label.box, PASSING_ROOM);
    const covered = !stop.isEnd
      ? []
      : scales.flatMap((scale) => fromDot.map((line) => lengthInside(line, nearName, scale)));
    const cost = (isBlocked ? 10_000 : 0) + (isUnderIcon ? 5_000 : 0) + sum(onRoute) + sum(covered);
    if (!best || cost < best.cost) best = { label, cost };
  }
  return best?.label;
}

/** In order of preference. */
function placesAround(width: number, height: number, gap: Point): Pick<Label, 'box' | 'align'>[] {
  const near = { x: gap.x * 0.7, y: gap.y * 0.7 };
  const right = { left: gap.x, right: gap.x + width };
  const left = { left: -gap.x - width, right: -gap.x };
  const nearRight = { left: near.x, right: near.x + width };
  const nearLeft = { left: -near.x - width, right: -near.x };
  const centre = { left: -width / 2, right: width / 2 };
  const middle = { top: -height / 2, bottom: height / 2 };
  const above = (by: number) => ({ top: -by - height, bottom: -by });
  const below = (by: number) => ({ top: by, bottom: by + height });
  return [
    { align: 'left', box: { ...right, ...middle } },
    { align: 'right', box: { ...left, ...middle } },
    { align: 'center', box: { ...centre, ...above(gap.y) } },
    { align: 'center', box: { ...centre, ...below(gap.y) } },
    { align: 'left', box: { ...nearRight, ...above(near.y) } },
    { align: 'left', box: { ...nearRight, ...below(near.y) } },
    { align: 'right', box: { ...nearLeft, ...above(near.y) } },
    { align: 'right', box: { ...nearLeft, ...below(near.y) } },
  ];
}

/** A few towns for orientation, the most important first. */
export function chooseTowns(
  towns: Town[],
  /** Names of the stations and of the ends of the route: their towns are not named again. */
  stopNames: string[],
  stopLabels: Label[],
  { finalView, lines, changes = [], columnRight, credit, measure }: Surroundings,
): Label[] {
  const route = lines.map((line) => line.map((point) => toScreen(finalView, point)));
  const taken = [
    ...iconAreas(lines, finalView),
    ...changes.map((change) => iconArea(change, finalView)),
    ...stopLabels.map(({ box, position }) => screenBox(withDot(box), toScreen(finalView, position))),
  ];
  const named = stopNames.map(asWords);
  const chosen: Label[] = [];
  for (const town of [...towns].sort(byImportance)) {
    if (chosen.length === MAX_TOWNS) break;
    if (named.some((name) => name.includes(asWords(town.name)) || name.includes(asWords(town.localName)))) continue;
    const width = measure(town.name, TOWN_STYLE);
    const box = { left: -width / 2, right: width / 2, top: -TOWN_GAP - TOWN_STYLE.size, bottom: -TOWN_GAP };
    const area = screenBox(withDot(box), toScreen(finalView, town.position));
    const padded = grow(area, TOWN_PADDING);
    if (!isInFrame(area, columnRight) || taken.some((other) => overlap(padded, other))) continue;
    if (isNearCredit(area, credit)) continue;
    if (route.some((line) => lengthInside(line, padded, 1) > 0)) continue;
    // The same town can come from several tiles: the second one finds its place taken.
    taken.push(area);
    chosen.push({ lines: [town.name], style: TOWN_STYLE, position: town.position, align: 'center', box });
  }
  return chosen;
}

/** Where the icon stands at first and at the end. */
const iconAreas = (lines: Point[][], finalView: View): Box[] =>
  [...(lines[0]?.slice(0, 1) ?? []), ...(lines.at(-1)?.slice(-1) ?? [])].map((end) => iconArea(end, finalView));

const iconArea = (place: Point, finalView: View): Box =>
  screenBox({ left: -ICON_ROOM, top: -ICON_ROOM, right: ICON_ROOM, bottom: ICON_ROOM }, toScreen(finalView, place));

function byImportance(a: Town, b: Town): number {
  // The name last: tiles arrive in any order, and the choice must not depend on it.
  return Number(b.isCity) - Number(a.isCity) || a.rank - b.rank || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
}

/** " saint etienne chateaucreux ", so that whole words can be looked for. */
function asWords(name: string): string {
  const plain = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return ` ${(plain.match(/[\p{L}\p{N}]+/gu) ?? []).join(' ')} `;
}

/** Names fade out before they reach the texts on the left. `left` is where the name starts on the screen. */
export const besideColumn = (left: number, columnRight: number): number => fadeIn(left - columnRight, COLUMN_FADE);

/** Names also fade out before they reach the credit of the map, which must stay readable. */
export const clearOfCredit = (name: Box, credit: Box): number => fadeIn(gapBetween(name, credit), CREDIT_FADE);

/** From 0 at 10 pixels to 1 at `full`. */
function fadeIn(gap: number, full: number): number {
  const t = Math.min(Math.max((gap - 10) / (full - 10), 0), 1);
  return t * t * (3 - 2 * t);
}

const gapBetween = (a: Box, b: Box): number =>
  Math.hypot(Math.max(a.left - b.right, b.left - a.right, 0), Math.max(a.top - b.bottom, b.top - a.bottom, 0));

/** A name that is still fading in the final view would never be fully visible. */
const isNearCredit = (name: Box, credit: Box): boolean => gapBetween(name, credit) < CREDIT_FADE;

export const screenBox = (box: Box, dot: Point): Box => ({
  left: dot.x + box.left,
  top: dot.y + box.top,
  right: dot.x + box.right,
  bottom: dot.y + box.bottom,
});

const withDot = ({ left, top, right, bottom }: Box): Box => ({
  left: Math.min(left, 0),
  top: Math.min(top, 0),
  right: Math.max(right, 0),
  bottom: Math.max(bottom, 0),
});

const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);

const grow = ({ left, top, right, bottom }: Box, by: number): Box => ({
  left: left - by,
  top: top - by,
  right: right + by,
  bottom: bottom + by,
});

const overlap = (a: Box, b: Box): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const contains = ({ left, top, right, bottom }: Box, { x, y }: Point): boolean =>
  x > left && x < right && y > top && y < bottom;

const isInFrame = ({ left, top, right, bottom }: Box, columnRight: number): boolean =>
  left >= columnRight + COLUMN_FADE &&
  right <= SCENE_WIDTH - FRAME_MARGIN &&
  top >= FRAME_MARGIN &&
  bottom <= SCENE_HEIGHT - FRAME_MARGIN;

/** How many pixels of a line are inside a box, once the line is enlarged around the origin. */
function lengthInside(line: Point[], box: Box, scale: number): number {
  let length = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1] as Point;
    const b = line[i] as Point;
    const [dx, dy] = [(b.x - a.x) * scale, (b.y - a.y) * scale];
    const [startX, endX] = crossing(a.x * scale, dx, box.left, box.right);
    const [startY, endY] = crossing(a.y * scale, dy, box.top, box.bottom);
    const share = Math.min(endX, endY, 1) - Math.max(startX, startY, 0);
    if (share > 0) length += share * Math.hypot(dx, dy);
  }
  return length;
}

/** When a move from `from` by `by` enters and leaves a range, as shares of the move. */
function crossing(from: number, by: number, min: number, max: number): [number, number] {
  if (by === 0) return from > min && from < max ? [-Infinity, Infinity] : [Infinity, -Infinity];
  const [a, b] = [(min - from) / by, (max - from) / by];
  return a < b ? [a, b] : [b, a];
}
