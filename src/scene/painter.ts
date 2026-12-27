import { COLOURS } from './colours.ts';
import { type Column, DISTANCE, layoutColumn, MARGIN } from './column.ts';
import { fontOf } from './fonts.ts';
import { besideColumn, COLUMN_FADE, chooseTowns, type Label, placeStops, screenBox, type Town } from './labels.ts';
import { type Point, SCENE_WIDTH, toScreen, toWorld, type View } from './mercator.ts';
import type { VideoProject } from './project.ts';
import { callIndexes, createRoute, travelled } from './route.ts';
import type { Measure, TextStyle } from './text-wrap.ts';
import { CREDIT, dateText, distanceText, trainTexts } from './texts.ts';
import { metresAt, stopOpacity, textOpacities } from './timeline.ts';

const LINE_WIDTH = { ahead: 5, travelled: 10 };
const DOT = { town: 4, passed: 8, end: 11, train: 15 };
const CREDIT_STYLE: TextStyle = { size: 24, weight: 400 };
/** Above the controls of the YouTube player. */
const CREDIT_Y = 976;

type Context = CanvasRenderingContext2D;

/** Everything over the map: route, names and texts. Returns what draws them on one frame. */
export function createPainter(project: VideoProject, finalView: View, towns: Town[], measure: Measure) {
  const { journey, path, from, to } = project;
  const route = createRoute(path);
  const column = layoutColumn(
    {
      from,
      to,
      date: dateText(journey.serviceDate),
      train: trainTexts(journey),
      distance: distanceText(route.distance),
    },
    measure,
  );

  const last = journey.calls.length - 1;
  const indexes = callIndexes(journey, path);
  const stops = journey.calls.map(({ station }, call) => ({
    name: call === 0 ? from : call === last ? to : station.name,
    position: route.points[indexes[call] as number] ?? toWorld(station.position),
    isEnd: call === 0 || call === last,
    metres: route.metres[indexes[call] as number] ?? 0,
  }));
  const surroundings = { finalView, route: route.points, columnRight: column.right, measure };
  const stopLabels = placeStops(stops, surroundings);
  const townLabels = chooseTowns(
    towns,
    [from, to, ...journey.calls.map(({ station }) => station.name)],
    stopLabels.filter((label) => label !== null),
    surroundings,
  );

  return (context: Context, frame: number, view: View) => {
    const metres = metresAt(route.distance, frame);
    const onScreen = (point: Point) => toScreen(view, point);
    const visibility = (label: Label) =>
      besideColumn(screenBox(label.box, onScreen(label.position)).left, column.right);

    for (const town of townLabels) {
      context.globalAlpha = visibility(town);
      paintDot(context, onScreen(town.position), DOT.town, COLOURS.name);
      paintLabel(context, town, onScreen(town.position), COLOURS.name);
    }

    context.globalAlpha = 1;
    paintLine(context, route.points.map(onScreen), LINE_WIDTH.ahead, fading(context, COLOURS.routeAhead, column.right));
    const done = travelled(route, metres).map(onScreen);
    paintLine(context, done, LINE_WIDTH.travelled, fading(context, COLOURS.route, column.right));

    const opacities = stops.map((stop) => (stop.isEnd ? 1 : stopOpacity(stop.metres, route.distance, frame)));
    stops.forEach(({ position, isEnd }, index) => {
      const dot = onScreen(position);
      context.globalAlpha = (opacities[index] as number) * besideColumn(dot.x, column.right);
      paintDot(context, dot, isEnd ? DOT.end : DOT.passed, COLOURS.stop, COLOURS.route);
    });
    context.globalAlpha = 1;
    paintDot(context, done.at(-1) as Point, DOT.train, COLOURS.route);

    stopLabels.forEach((label, index) => {
      if (!label) return;
      context.globalAlpha = (opacities[index] as number) * visibility(label);
      paintLabel(context, label, onScreen(label.position), COLOURS.text);
    });

    paintColumn(context, column, distanceText(metres), textOpacities(frame));
  };
}

function paintLine(context: Context, points: Point[], width: number, colour: CanvasGradient) {
  context.beginPath();
  for (const { x, y } of points) context.lineTo(x, y);
  context.lineWidth = width;
  context.lineJoin = context.lineCap = 'round';
  context.strokeStyle = colour;
  context.stroke();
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

function paintLabel(context: Context, { lines, style, align, box }: Label, dot: Point, colour: string) {
  const { left, top, right, bottom } = screenBox(box, dot);
  const x = { left, center: (left + right) / 2, right }[align];
  const lineHeight = (bottom - top) / lines.length;
  context.textAlign = align;
  lines.forEach((line, index) => {
    // Capitals are centred on the height of the line.
    paintText(context, line, x, top + (index + 0.5) * lineHeight + 0.35 * style.size, style, colour, 9);
  });
  context.textAlign = 'left';
}

function paintColumn(
  context: Context,
  { title, details, distanceY }: Column,
  distance: string,
  opacities: ReturnType<typeof textOpacities>,
) {
  context.globalAlpha = opacities.title;
  for (const { text, y } of title.lines) paintText(context, text, MARGIN, y, title.style, COLOURS.text);
  context.globalAlpha = opacities.details;
  for (const { text, y } of details.lines) paintText(context, text, MARGIN, y, details.style, COLOURS.softText);
  context.globalAlpha = opacities.distance;
  paintText(context, distance, MARGIN, distanceY, DISTANCE, COLOURS.route);
  context.globalAlpha = 1;
  paintText(context, CREDIT, MARGIN, CREDIT_Y, CREDIT_STYLE, COLOURS.softText);
}

function paintText(
  context: Context,
  text: string,
  x: number,
  y: number,
  style: TextStyle,
  colour: string,
  haloWidth = 0,
) {
  context.font = fontOf(style);
  if (haloWidth > 0) {
    context.lineWidth = haloWidth;
    context.lineJoin = 'round';
    context.strokeStyle = COLOURS.land;
    context.strokeText(text, x, y);
  }
  context.fillStyle = colour;
  context.fillText(text, x, y);
}
