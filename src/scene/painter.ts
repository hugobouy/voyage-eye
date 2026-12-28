import { firstLeg } from '../core/journey.ts';
import { type Column, DISTANCE, layoutColumn, MARGIN } from './column.ts';
import { type Dashes, dashesAt } from './dashes.ts';
import { fontOf } from './fonts.ts';
import { ICON_GRID, ICONS } from './icons.ts';
import {
  besideColumn,
  COLUMN_FADE,
  chooseTowns,
  type Label,
  placeStops,
  screenBox,
  type Town,
  VEHICLE_RADIUS,
} from './labels.ts';
import { LOOKS, type Look } from './looks.ts';
import { type Point, SCENE_WIDTH, scaleAt, toScreen, toWorld, type View } from './mercator.ts';
import type { VideoProject } from './project.ts';
import { callIndexes, createRoute, lengthOf, travelled } from './route.ts';
import type { Measure, TextStyle } from './text-wrap.ts';
import { CREDIT, counterText, dateText, trainTexts } from './texts.ts';
import { metresAt, stopOpacity, textOpacities } from './timeline.ts';

const LINE_WIDTH = { ahead: 5, travelled: 10 };
const DOT = { town: 4, passed: 8, end: 11 };
/** The moving dot, with the icon of the type of transport. */
const VEHICLE = { radius: VEHICLE_RADIUS, icon: 43 };
const HALO_WIDTH = 9;
const CREDIT_STYLE: TextStyle = { size: 24, weight: 400 };
/** Above the controls of the YouTube player. */
const CREDIT_Y = 976;

type Context = CanvasRenderingContext2D;

/** Everything over the map: route, icon, names and texts. Returns what draws them on one frame. */
export function createPainter(project: VideoProject, finalView: View, towns: Town[], measure: Measure) {
  const { from, to } = project;
  const { leg, path } = firstLeg(project);
  const look = LOOKS[project.look];
  const route = createRoute(path);
  const column = layoutColumn(
    {
      from,
      to,
      date: dateText(leg.serviceDate),
      train: trainTexts(leg),
      distance: counterText(path, route.distance),
    },
    measure,
  );

  const last = leg.calls.length - 1;
  const indexes = callIndexes(leg, path);
  const stops = leg.calls.map(({ station }, call) => ({
    name: call === 0 ? from : call === last ? to : station.name,
    position: route.points[indexes[call] as number] ?? toWorld(station.position),
    isEnd: call === 0 || call === last,
    metres: route.metres[indexes[call] as number] ?? 0,
  }));
  const surroundings = { finalView, route: route.points, columnRight: column.right, measure };
  const stopLabels = placeStops(stops, surroundings);
  const townLabels = chooseTowns(
    towns,
    [from, to, ...leg.calls.map(({ station }) => station.name)],
    stopLabels.filter((label) => label !== null),
    surroundings,
  );

  // The icon depends on the type of transport, the dashes on whether the real route is known.
  const icon = new Path2D(ICONS[leg.mode]);
  const finalLength = lengthOf(route) * scaleAt(finalView.zoom);

  return (context: Context, frame: number, view: View) => {
    const metres = metresAt(route.distance, frame);
    const onScreen = (point: Point) => toScreen(view, point);
    const visibility = (label: Label) =>
      besideColumn(screenBox(label.box, onScreen(label.position)).left, column.right);

    for (const town of townLabels) {
      context.globalAlpha = visibility(town);
      paintDot(context, onScreen(town.position), DOT.town, look.name);
      paintLabel(context, town, onScreen(town.position), look.name, look.land);
    }

    context.globalAlpha = 1;
    const dashes = path.isIndicative ? dashesAt(finalLength, view.zoom - finalView.zoom) : undefined;
    const ahead = fading(context, look.routeAhead, column.right);
    paintLine(context, route.points.map(onScreen), LINE_WIDTH.ahead, ahead, dashes);
    const done = travelled(route, metres).map(onScreen);
    paintLine(context, done, LINE_WIDTH.travelled, fading(context, look.route, column.right), dashes);

    const opacities = stops.map((stop) => (stop.isEnd ? 1 : stopOpacity(stop.metres, route.distance, frame)));
    stops.forEach(({ position, isEnd }, index) => {
      const dot = onScreen(position);
      context.globalAlpha = (opacities[index] as number) * besideColumn(dot.x, column.right);
      paintDot(context, dot, isEnd ? DOT.end : DOT.passed, look.stop, look.route);
    });
    stopLabels.forEach((label, index) => {
      if (!label) return;
      context.globalAlpha = (opacities[index] as number) * visibility(label);
      paintLabel(context, label, onScreen(label.position), look.text, look.land);
    });

    context.globalAlpha = 1;
    paintVehicle(context, done.at(-1) as Point, icon, look);

    paintColumn(context, column, counterText(path, metres), textOpacities(frame), look);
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

/** Always upright, whatever the direction. The thin edge keeps it apart from the line. */
function paintVehicle(context: Context, { x, y }: Point, icon: Path2D, look: Look) {
  paintDot(context, { x, y }, VEHICLE.radius, look.route, look.stop);
  const scale = VEHICLE.icon / ICON_GRID;
  context.save();
  context.translate(x - VEHICLE.icon / 2, y - VEHICLE.icon / 2);
  context.scale(scale, scale);
  context.fillStyle = look.stop;
  context.fill(icon, 'evenodd');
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
  distance: string,
  opacities: ReturnType<typeof textOpacities>,
  look: Look,
) {
  context.globalAlpha = opacities.title;
  for (const { text, y } of title.lines) paintText(context, text, MARGIN, y, title.style, look.text);
  context.globalAlpha = opacities.details;
  for (const { text, y } of details.lines) paintText(context, text, MARGIN, y, details.style, look.softText);
  context.globalAlpha = opacities.distance;
  paintText(context, distance, MARGIN, distanceY, DISTANCE, look.route);
  context.globalAlpha = 1;
  paintText(context, CREDIT, MARGIN, CREDIT_Y, CREDIT_STYLE, look.softText);
}

function paintText(
  context: Context,
  text: string,
  x: number,
  y: number,
  style: TextStyle,
  colour: string,
  /** For text over the map: a thin edge in this colour. */
  haloColour?: string,
) {
  context.font = fontOf(style);
  if (haloColour) {
    context.lineWidth = HALO_WIDTH;
    context.lineJoin = 'round';
    context.strokeStyle = haloColour;
    context.strokeText(text, x, y);
  }
  context.fillStyle = colour;
  context.fillText(text, x, y);
}
