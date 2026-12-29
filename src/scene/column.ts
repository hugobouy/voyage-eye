import { type Measure, type TextStyle, wrap } from './text-wrap.ts';

/** The texts on the left: about the first 36 % of the width, margin included. */
export const MARGIN = 110;
const MAX_WIDTH = 580;
const TOP = 124;

const TITLE_SIZES = [100, 92, 84, 76, 68, 60, 56, 52];
const MAX_TITLE_LINES = 3;
/** For each of the two names, when even the smallest size needs too many lines. */
const MAX_NAME_LINES = 3;
const DETAIL: TextStyle = { size: 42, weight: 400 };
/** From the bottom of the title to the first detail, and from each to the next. Between baselines, as the next one. */
const DETAIL_GAP = 82;
const DETAIL_STEP = 56;
/** From what is above the distance. */
const DISTANCE_GAP = 102;
/** For the name of the train, and for the operator. */
const MAX_TRAIN_LINES = 2;
export const DISTANCE: TextStyle = { size: 58, weight: 600 };

export interface PlacedLine {
  text: string;
  /** Vertical position of the baseline. */
  y: number;
}

export interface Column {
  title: { lines: PlacedLine[]; style: TextStyle };
  /** For each leg. A line that stays the same has the same place. */
  details: { lines: PlacedLine[][]; style: TextStyle };
  /** Missing when the distance is hidden. */
  distanceY?: number;
  /** Where the widest text ends. */
  right: number;
}

export interface LegTexts {
  /** Missing when it is hidden. */
  date?: string;
  /** One or two texts, each on its own line. None when they are hidden. */
  train: string[];
}

export interface ColumnTexts {
  from: string;
  to: string;
  legs: LegTexts[];
  /** The longest the counter gets. Missing when it is hidden. */
  distance?: string;
}

export function layoutColumn({ from, to, legs, distance }: ColumnTexts, measure: Measure): Column {
  const title = fitTitle([from, `to ${to}`], measure);
  const titleHeight = title.style.size;
  const titleLines = title.lines.map((text, index) => ({ text, y: TOP + (0.76 + index) * titleHeight }));
  const titleBottom = TOP + (title.lines.length - 0.24) * titleHeight;

  const details = legs.map(({ date, train }) => [
    ...(date === undefined ? [] : [date]),
    ...train.flatMap((text) => wrap(text, DETAIL, MAX_WIDTH, measure, MAX_TRAIN_LINES).lines),
  ]);
  const detailLines = details.map((lines) =>
    lines.map((text, index) => ({ text, y: titleBottom + DETAIL_GAP + index * DETAIL_STEP })),
  );
  // Room for the leg with the most lines, so that the distance never moves.
  const mostLines = Math.max(...details.map((lines) => lines.length));

  // Without any detail, the distance takes their place below the title.
  const detailsBottom = titleBottom + (mostLines && DETAIL_GAP + (mostLines - 1) * DETAIL_STEP);

  const widths = [
    ...title.lines.map((text) => measure(text, title.style)),
    ...details.flat().map((text) => measure(text, DETAIL)),
    ...(distance === undefined ? [] : [measure(distance, DISTANCE)]),
  ];
  return {
    title: { lines: titleLines, style: title.style },
    details: { lines: detailLines, style: DETAIL },
    ...(distance !== undefined && { distanceY: detailsBottom + DISTANCE_GAP }),
    right: MARGIN + Math.max(...widths),
  };
}

/** The largest size at which the names take few lines, without cutting a word. */
function fitTitle(names: string[], measure: Measure): { lines: string[]; style: TextStyle } {
  for (const size of TITLE_SIZES) {
    const style: TextStyle = { size, weight: 600 };
    const wrapped = names.map((name) => wrap(name, style, MAX_WIDTH, measure));
    const lines = wrapped.flatMap((name) => name.lines);
    if (lines.length <= MAX_TITLE_LINES && !wrapped.some(({ isCut }) => isCut)) return { lines, style };
  }
  const style: TextStyle = { size: Math.min(...TITLE_SIZES), weight: 600 };
  return { lines: names.flatMap((name) => wrap(name, style, MAX_WIDTH, measure, MAX_NAME_LINES).lines), style };
}
