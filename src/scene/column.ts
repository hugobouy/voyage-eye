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
  details: { lines: PlacedLine[]; style: TextStyle };
  distanceY: number;
  /** Where the widest text ends. */
  right: number;
}

export interface ColumnTexts {
  from: string;
  to: string;
  date: string;
  /** One or two texts, each on its own line. */
  train: string[];
  /** The longest the counter gets. */
  distance: string;
}

export function layoutColumn({ from, to, date, train, distance }: ColumnTexts, measure: Measure): Column {
  const title = fitTitle([from, `to ${to}`], measure);
  const titleHeight = title.style.size;
  const titleLines = title.lines.map((text, index) => ({ text, y: TOP + (0.76 + index) * titleHeight }));
  const titleBottom = TOP + (title.lines.length - 0.24) * titleHeight;

  const details = [date, ...train.flatMap((text) => wrap(text, DETAIL, MAX_WIDTH, measure, MAX_TRAIN_LINES).lines)];
  const detailLines = details.map((text, index) => ({ text, y: titleBottom + 82 + index * 56 }));

  const widths = [
    ...title.lines.map((text) => measure(text, title.style)),
    ...details.map((text) => measure(text, DETAIL)),
    measure(distance, DISTANCE),
  ];
  return {
    title: { lines: titleLines, style: title.style },
    details: { lines: detailLines, style: DETAIL },
    distanceY: titleBottom + 82 + (details.length - 1) * 56 + 102,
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
