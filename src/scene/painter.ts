import { formatDate } from '../core/format.ts';
import type { VideoText } from '../core/video.ts';
import { type Column, DISTANCE, layoutColumn, MARGIN, type PlacedLine } from './column.ts';
import { type Dashes, dashesAt } from './dashes.ts';
import { fontOf } from './fonts.ts';
import { ICON_GRID, ICONS } from './icons.ts';
import {
  besideColumn,
  COLUMN_FADE,
  chooseTowns,
  clearOfCredit,
  type Label,
  placeStops,
  screenBox,
  type Town,
  VEHICLE_RADIUS,
} from './labels.ts';
import { edgeOver, type Look, lookOf, MIN_CONTRAST } from './looks.ts';
import { type Point, SCENE_WIDTH, scaleAt, toScreen, type View } from './mercator.ts';
import type { VideoProject } from './project.ts';
import { lengthOf, travelled } from './route.ts';
import { stopsOf } from './stops.ts';
import type { Measure, TextStyle } from './text-wrap.ts';
import { CREDIT, counterText, MADE_WITH, trainTexts } from './texts.ts';
import { shownLeg, stopOpacity, textOpacities } from './timeline.ts';
import { momentAt, type Trip } from './trip.ts';

const LINE_WIDTH = { ahead: 5, travelled: 10 };
const DOT = { town: 4, passed: 8, change: 11, end: 11 };
/** The moving dot, with the icon of the type of transport. */
const VEHICLE = { radius: VEHICLE_RADIUS, icon: 43 };
/** Around names, and around the other texts that need an edge over a city. */
const HALO_WIDTH = 9;
const TEXT_EDGE_WIDTH = 6;
const CREDIT_STYLE: TextStyle = { size: 24, weight: 400 };
/** Above the controls of the YouTube player. */
const CREDIT_Y = 976;
/** Just above the credit. */
const MADE_WITH_Y = CREDIT_Y - 34;

type Context = CanvasRenderingContext2D;

/** Everything over the map: route, icon, names and texts. Returns what draws them on one frame. */
export function createPainter(project: VideoProject, trip: Trip, finalView: View, towns: Town[], measure: Measure) {
  const { from, to, legs, hiddenTexts, format } = project;
  const { routes, spans } = trip;
  const look = lookOf(project);
  const edges = {
    details: edgeOver(look, look.softText, MIN_CONTRAST.large),
    distance: edgeOver(look, look.route, MIN_CONTRAST.large),
    smallLines: edgeOver(look, look.softText, MIN_CONTRAST.small),
  };
  const isShown = (text: VideoText) => !hiddenTexts.includes(text);
  const column = layoutColumn(
    {
      from,
      to,
      legs: legs.map(({ leg }) => ({
        ...(isShown('date') && { date: formatDate(leg.serviceDate, format) }),
        train: isShown('train') ? trainTexts(leg) : [],
      })),
      ...(isShown('distance') && { distance: counterText(trip, trip.distance, format) }),
    },
    measure,
  );

  const stops = stopsOf(project, trip, finalView);
  // Names also avoid the crossings between legs, because the icon passes there.
  const lines = routes.flatMap(({ points }, leg) => {
    const next = routes[leg + 1]?.points[0];
    return next ? [points, [points.at(-1) as Point, next]] : [points];
  });
  const changes = stops.filter(({ isChange }) => isChange).map(({ position }) => position);
  // From the bottom up.
  const smallLines = [
    { text: CREDIT, y: CREDIT_Y },
    ...(isShown('made-with') ? [{ text: MADE_WITH, y: MADE_WITH_Y }] : []),
  ];
  const credit = {
    left: MARGIN,
    top: (smallLines.at(-1) as PlacedLine).y - CREDIT_STYLE.size,
    right: MARGIN + Math.max(...smallLines.map(({ text }) => measure(text, CREDIT_STYLE))),
    bottom: CREDIT_Y + CREDIT_STYLE.size / 4,
  };
  const surroundings = { finalView, lines, changes, columnRight: column.right, credit, measure };
  const stopLabels = placeStops(stops, surroundings);
  const townLabels = chooseTowns(
    towns,
    [from, to, ...legs.flatMap(({ leg }) => leg.calls.map(({ station }) => station.name))],
    stopLabels.filter((label) => label !== null),
    surroundings,
  );

  // The icon depends on the type of transport, the dashes on whether the real route is known.
  const paths = new Map(legs.map(({ leg }) => [leg.mode, new Path2D(ICONS[leg.mode])]));
  const icons = legs.map(({ leg }) => paths.get(leg.mode) as Path2D);
  const finalLengths = routes.map((route) => lengthOf(route) * scaleAt(finalView.zoom));

  return (context: Context, frame: number, view: View) => {
    const now = momentAt(trip, frame);
    const onScreen = (point: Point) => toScreen(view, point);
    const visibility = (label: Label) => {
      const name = screenBox(label.box, onScreen(label.position));
      return besideColumn(name.left, column.right) * clearOfCredit(name, credit);
    };

    for (const town of townLabels) {
      context.globalAlpha = visibility(town);
      paintDot(context, onScreen(town.position), DOT.town, look.name);
      paintLabel(context, town, onScreen(town.position), look.name, look.land);
    }

    context.globalAlpha = 1;
    const dashes = legs.map(({ path }, leg) =>
      path.isIndicative ? dashesAt(finalLengths[leg] as number, view.zoom - finalView.zoom) : undefined,
    );
    const ahead = fading(context, look.routeAhead, column.right);
    routes.forEach(({ points }, leg) => {
      paintLine(context, points.map(onScreen), LINE_WIDTH.ahead, ahead, dashes[leg]);
    });
    const done = fading(context, look.route, column.right);
    routes.slice(0, now.leg + 1).forEach((route, leg) => {
      const points = leg < now.leg ? route.points : travelled(route, now.legMetres);
      paintLine(context, points.map(onScreen), LINE_WIDTH.travelled, done, dashes[leg]);
    });

    const opacities = stops.map(({ isEnd, arrival }) => (isEnd ? 1 : stopOpacity(arrival, frame)));
    stops.forEach(({ position, isEnd, isChange }, index) => {
      const dot = onScreen(position);
      // The dots of changes are there from the start, or the next line would begin nowhere. Their names come later.
      const opacity = isChange ? 1 : (opacities[index] as number);
      context.globalAlpha = opacity * besideColumn(dot.x, column.right);
      paintDot(context, dot, isEnd ? DOT.end : isChange ? DOT.change : DOT.passed, look.stop, look.route);
    });
    stopLabels.forEach((label, index) => {
      if (!label) return;
      context.globalAlpha = (opacities[index] as number) * visibility(label);
      paintLabel(context, label, onScreen(label.position), look.text, look.land);
    });

    const shown = shownLeg(spans, frame);
    context.globalAlpha = 1;
    paintVehicle(context, onScreen(now.position), icons, shown, look);
    paintColumn(context, column, shown, counterText(trip, now.metres, format), textOpacities(frame), look, edges);
    // Always there, from the first frame.
    for (const { text, y } of smallLines) {
      paintText(context, text, MARGIN, y, CREDIT_STYLE, look.softText, edges.smallLines, TEXT_EDGE_WIDTH);
    }
  };
}

function paintLine(context: Context, points: Point[], width: number, colour: CanvasGradient, dashes?: Dashes) {
  context.beginPath();
  for (const { x, y } of points) context.lineTo(x, y);
  context.lineWidth = width;
  context.lineJoin = context.lineCap = 'round';
  context.strokeStyle = colour;
  context.setLineDash(dashes?.pattern ?? []);
  context.lineDashOffset = dashes?.offset ?? 0;
  context.stroke();
  context.setLineDash([]);
}

/** The route disappears under the texts on the left, as names do. */
function fading(context: Context, colour: string, columnRight: number): CanvasGradient {
  const gradient = context.createLinearGradient(0, 0, SCENE_WIDTH, 0);
  gradient.addColorStop((columnRight + 10) / SCENE_WIDTH, `${colour}00`);
  gradient.addColorStop((columnRight + COLUMN_FADE) / SCENE_WIDTH, colour);
  return gradient;
}

function paintDot(context: Context, { x, y }: Point, radius: number, colour: string, outline?: string) {
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.fillStyle = colour;
  context.fill();
  if (!outline) return;
  context.lineWidth = 5;
  context.strokeStyle = outline;
  context.stroke();
}

type ShownLeg = ReturnType<typeof shownLeg>;

/** How visible the icon and the texts of a leg are. One goes before the next comes: two texts at once cannot be read. */
function presence({ leg: current, next }: ShownLeg, leg: number): number {
  if (leg === current) return Math.max(0, 1 - 2 * next);
  return leg === current + 1 ? Math.max(0, 2 * next - 1) : 0;
}

/** Always upright, whatever the direction. The thin edge keeps it apart from the line. */
function paintVehicle(context: Context, { x, y }: Point, icons: Path2D[], shown: ShownLeg, look: Look) {
  paintDot(context, { x, y }, VEHICLE.radius, look.route, look.stop);
  const scale = VEHICLE.icon / ICON_GRID;
  context.save();
  context.translate(x - VEHICLE.icon / 2, y - VEHICLE.icon / 2);
  context.scale(scale, scale);
  context.fillStyle = look.stop;
  icons.forEach((icon, leg) => {
    // From one train to another, the icon stays.
    const isKept = icons[shown.leg + 1] === icons[shown.leg];
    const opacity = isKept ? Number(leg === shown.leg) : presence(shown, leg);
    if (opacity === 0) return;
    context.globalAlpha = opacity;
    context.fill(icon, 'evenodd');
  });
  context.restore();
}

function paintLabel(
  context: Context,
  { lines, style, align, box }: Label,
  dot: Point,
  colour: string,
  haloColour: string,
) {
  const { left, top, right, bottom } = screenBox(box, dot);
  const x = { left, center: (left + right) / 2, right }[align];
  const lineHeight = (bottom - top) / lines.length;
  context.textAlign = align;
  lines.forEach((line, index) => {
    // Capitals are centred on the height of the line.
    paintText(context, line, x, top + (index + 0.5) * lineHeight + 0.35 * style.size, style, colour, haloColour);
  });
  context.textAlign = 'left';
}

function paintColumn(
  context: Context,
  { title, details, distanceY }: Column,
  shown: ShownLeg,
  distance: string,
  opacities: ReturnType<typeof textOpacities>,
  look: Look,
  edges: { details?: string | undefined; distance?: string | undefined },
) {
  context.globalAlpha = opacities.title;
  for (const { text, y } of title.lines) paintText(context, text, MARGIN, y, title.style, look.text);
  details.lines.forEach((lines, leg) => {
    const [before, after] = [details.lines[leg - 1], details.lines[leg + 1]];
    for (const [index, { text, y }] of lines.entries()) {
      // A line that both legs share, such as the date, stays still. The leg that ends draws it.
      const isKept = shown.next > 0 && leg === shown.leg && after?.[index]?.text === text;
      const isDrawn = shown.next > 0 && leg === shown.leg + 1 && before?.[index]?.text === text;
      const opacity = isKept ? 1 : isDrawn ? 0 : presence(shown, leg);
      if (opacity === 0) continue;
      context.globalAlpha = opacities.details * opacity;
      paintText(context, text, MARGIN, y, details.style, look.softText, edges.details, TEXT_EDGE_WIDTH);
    }
  });
  if (distanceY !== undefined) {
    context.globalAlpha = opacities.distance;
    paintText(context, distance, MARGIN, distanceY, DISTANCE, look.route, edges.distance, TEXT_EDGE_WIDTH);
  }
  context.globalAlpha = 1;
}

function paintText(
  context: Context,
  text: string,
  x: number,
  y: number,
  style: TextStyle,
  colour: string,
  /** For text over the map: a thin edge in this colour. */
  haloColour?: string | undefined,
  haloWidth = HALO_WIDTH,
) {
  context.font = fontOf(style);
  if (haloColour) {
    context.lineWidth = haloWidth;
    context.lineJoin = 'round';
    context.strokeStyle = haloColour;
    context.strokeText(text, x, y);
  }
  context.fillStyle = colour;
  context.fillText(text, x, y);
}
