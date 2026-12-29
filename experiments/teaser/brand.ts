import { ease, lerp } from '../../src/scene/easing.ts';
import { fontOf } from '../../src/scene/fonts.ts';
import { type Point, SCENE_HEIGHT, SCENE_WIDTH } from '../../src/scene/mercator.ts';
import { type AppPicture, type Clicks, PANEL } from './journeys.ts';
import type { Caption } from './storyboard.ts';

// What the teaser adds to the videos of the app: the opening, the app itself, the captions and the end. Colours and type are
// those of docs/in-depth/brand.md. Everything is drawn from the time alone.

const COLOURS = { background: '#ffffff', soft: '#f5f3f2', ink: '#1c1a20', quiet: '#5f5a5c' };
export const POPPY = '#e8302a';
/** As the texts of the videos. */
const MARGIN = 110;

type Context = CanvasRenderingContext2D;

function write(context: Context, text: string, x: number, y: number, size: number, colour: string, weight = 600) {
  context.font = fontOf({ size, weight: weight as 400 | 600 });
  context.fillStyle = colour;
  context.fillText(text, x, y);
}

function fill(context: Context, colour: string) {
  context.fillStyle = colour;
  context.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

// The opening: a route draws itself, from a hollow station to a full one, as in the logo.

const ROUTE: [Point, Point, Point, Point][] = [
  [
    { x: 126, y: 800 },
    { x: 330, y: 960 },
    { x: 520, y: 930 },
    { x: 690, y: 830 },
  ],
  [
    { x: 690, y: 830 },
    { x: 860, y: 730 },
    { x: 960, y: 700 },
    { x: 1090, y: 790 },
  ],
  [
    { x: 1090, y: 790 },
    { x: 1250, y: 900 },
    { x: 1400, y: 760 },
    { x: 1420, y: 560 },
  ],
];
const STEPS = 200;
const ROUTE_POINTS: Point[] = ROUTE.flatMap((curve) =>
  Array.from({ length: STEPS }, (_, step) => bezier(curve, step / (STEPS - 1))),
);
const ROUTE_TIME = { start: -0.5, end: 2.9 };

function bezier([a, b, c, d]: [Point, Point, Point, Point], t: number): Point {
  const at = (axis: 'x' | 'y') =>
    (1 - t) ** 3 * a[axis] + 3 * (1 - t) ** 2 * t * b[axis] + 3 * (1 - t) * t ** 2 * c[axis] + t ** 3 * d[axis];
  return { x: at('x'), y: at('y') };
}

const drawnPoints = (time: number) =>
  Math.max(1, Math.round(ease(time, ROUTE_TIME.start, ROUTE_TIME.end) * ROUTE_POINTS.length));

export const openingFocus = (time: number): Point => ROUTE_POINTS[drawnPoints(time) - 1] as Point;

export function paintOpening(context: Context, time: number) {
  fill(context, COLOURS.background);
  // There from the first frame, which is also the picture shown before the video plays.
  write(context, 'Remember that', MARGIN, 330, 150, COLOURS.ink);
  write(context, 'train journey?', MARGIN, 500, 150, COLOURS.ink);

  context.beginPath();
  for (const { x, y } of ROUTE_POINTS.slice(0, drawnPoints(time))) context.lineTo(x, y);
  context.lineWidth = 16;
  context.lineCap = context.lineJoin = 'round';
  context.strokeStyle = POPPY;
  context.stroke();
  const [first] = ROUTE_POINTS as [Point];
  circle(context, first, 18, COLOURS.background);
  context.lineWidth = 13;
  context.strokeStyle = POPPY;
  context.stroke();
  circle(context, openingFocus(time), 26, POPPY);
}

function circle(context: Context, { x, y }: Point, radius: number, colour: string) {
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.fillStyle = colour;
  context.fill();
}

// The app: real pictures of it, with a pointer that we draw.

export interface AppPictures {
  pictures: Record<AppPicture, ImageBitmap>;
  clicks: Clicks;
}

const CARD = { x: 950, y: 90, scale: 1.88 };
const SCROLL = { from: 130, to: 566 };
const APP = {
  toFind: { start: 0.35, end: 1.05 },
  find: 1.2,
  trains: { start: 1.25, end: 1.5 },
  scroll: { start: 1.45, end: 2.45 },
  toSave: { start: 1.9, end: 2.95 },
  save: 3.3,
};
const POINTER_START = { x: 860, y: 1000 };

const scrollAt = (time: number) => lerp(SCROLL.from, SCROLL.to, ease(time, APP.scroll.start, APP.scroll.end));

function pointerAt(time: number, { find, save }: Clicks): Point {
  const onScreen = ({ x, y }: Point, scroll: number) => ({
    x: CARD.x + x * CARD.scale,
    y: CARD.y + (y - scroll) * CARD.scale,
  });
  const [a, b] = [onScreen(find, SCROLL.from), onScreen(save, SCROLL.to)];
  const first = ease(time, APP.toFind.start, APP.toFind.end);
  const second = ease(time, APP.toSave.start, APP.toSave.end);
  const from = { x: lerp(POINTER_START.x, a.x, first), y: lerp(POINTER_START.y, a.y, first) };
  return { x: lerp(from.x, b.x, second), y: lerp(from.y, b.y, second) };
}

export const appFocus = (time: number, { clicks }: AppPictures): Point => pointerAt(time, clicks);

export function paintApp(context: Context, time: number, app: AppPictures) {
  fill(context, COLOURS.soft);
  write(context, 'Find the train', MARGIN, 430, 84, COLOURS.ink);
  write(context, 'in past timetables', MARGIN, 530, 84, COLOURS.ink);
  write(context, 'France, Spain and Italy', MARGIN, 630, 50, COLOURS.quiet, 400);

  const width = PANEL.width * CARD.scale;
  const height = SCENE_HEIGHT - CARD.y;
  context.save();
  context.beginPath();
  // Its lower corners are out of the picture.
  context.roundRect(CARD.x, CARD.y, width, height + 100, 10 * CARD.scale);
  context.shadowColor = 'rgb(28 26 32 / 18%)';
  // The shadow is in real pixels, whatever the scale.
  const { a: scale } = context.getTransform();
  context.shadowBlur = 50 * scale;
  context.shadowOffsetY = 12 * scale;
  context.fillStyle = COLOURS.background;
  context.fill();
  context.shadowColor = 'transparent';
  context.clip();
  const scroll = scrollAt(time);
  const show = (name: AppPicture, opacity: number) => {
    if (opacity === 0) return;
    const picture = app.pictures[name];
    const density = picture.width / PANEL.width;
    const visible = height / CARD.scale;
    context.globalAlpha = opacity;
    context.drawImage(
      picture,
      0,
      scroll * density,
      picture.width,
      visible * density,
      CARD.x,
      CARD.y,
      width,
      visible * CARD.scale,
    );
  };
  show('form', 1);
  show('trains', ease(time, APP.trains.start, APP.trains.end));
  show('save', ease(time, APP.toSave.end - 0.15, APP.toSave.end));
  context.restore();

  const pointer = pointerAt(time, app.clicks);
  for (const click of [APP.find, APP.save]) paintClick(context, pointer, time - click);
  paintPointer(context, pointer);
}

function paintClick(context: Context, at: Point, time: number) {
  if (time < 0 || time > 0.4) return;
  context.beginPath();
  context.arc(at.x, at.y, lerp(12, 70, ease(time, 0, 0.4)), 0, 2 * Math.PI);
  context.lineWidth = 8;
  context.strokeStyle = POPPY;
  context.globalAlpha = 1 - ease(time, 0.1, 0.4);
  context.stroke();
  context.globalAlpha = 1;
}

/** An arrow, with its tip at the given place. */
function paintPointer(context: Context, { x, y }: Point) {
  context.beginPath();
  for (const [dx, dy] of [
    [0, 0],
    [0, 62],
    [14, 49],
    [24, 72],
    [35, 67],
    [25, 45],
    [44, 45],
  ] as const)
    context.lineTo(x + dx, y + dy);
  context.closePath();
  context.lineJoin = 'round';
  context.lineWidth = 9;
  context.strokeStyle = COLOURS.background;
  context.stroke();
  context.fillStyle = COLOURS.ink;
  context.fill();
}

// The captions: a panel over the map, so that they are not taken for the texts of the video.

const CAPTION = { size: 62, step: 76, paddingX: 40, paddingY: 30, bottom: 900, fade: 0.4, rise: 26 };

export function paintCaption(context: Context, { lines, start, end }: Caption, time: number) {
  if (time < start || time >= end) return;
  const shown = Math.min(ease(time, start, start + CAPTION.fade), 1 - ease(time, end - CAPTION.fade, end));
  if (shown === 0) return;
  context.font = fontOf({ size: CAPTION.size, weight: 600 });
  const width = Math.max(...lines.map((line) => context.measureText(line).width)) + 2 * CAPTION.paddingX;
  const height = lines.length * CAPTION.step + 2 * CAPTION.paddingY;
  const top = CAPTION.bottom - height + (1 - shown) * CAPTION.rise;
  context.save();
  context.globalAlpha = shown;
  context.beginPath();
  context.roundRect(MARGIN, top, width, height, 18);
  context.fillStyle = COLOURS.background;
  context.fill();
  lines.forEach((line, index) => {
    const y = top + CAPTION.paddingY + (index + 0.5) * CAPTION.step + 0.35 * CAPTION.size;
    write(context, line, MARGIN + CAPTION.paddingX, y, CAPTION.size, COLOURS.ink);
  });
  context.restore();
}

// The end.

export function paintEnd(context: Context, time: number, logo: HTMLImageElement) {
  fill(context, COLOURS.background);
  const width = 1080;
  const height = (width * logo.height) / logo.width;
  context.drawImage(logo, (SCENE_WIDTH - width) / 2, 250, width, height);
  context.textAlign = 'center';
  const lines = [
    { text: 'Free and open source', y: 640, size: 76, colour: COLOURS.ink, weight: 600, at: 0.4 },
    {
      text: 'Runs on your own computer. Videos up to 4K at 60 fps.',
      y: 730,
      size: 52,
      colour: COLOURS.quiet,
      weight: 400,
      at: 0.5,
    },
    { text: 'github.com/hugobouy/voyage-eye', y: 870, size: 58, colour: COLOURS.ink, weight: 600, at: 0.6 },
  ];
  for (const { text, y, size, colour, weight, at } of lines) {
    context.globalAlpha = ease(time, at, at + 0.5);
    write(context, text, SCENE_WIDTH / 2, y, size, colour, weight);
  }
  context.globalAlpha = 1;
  context.textAlign = 'left';
}
