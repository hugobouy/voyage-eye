export interface TextStyle {
  /** Pixels of the scene. */
  size: number;
  weight: 400 | 600;
}

export type Measure = (text: string, style: TextStyle) => number;

export interface WrappedText {
  lines: string[];
  /** Whether a word was too long for a line, or the text for the number of lines. */
  isCut: boolean;
}

/** No line is wider than `maxWidth`. Lines break after spaces. A word too long for a line breaks at its hyphens, or anywhere. */
export function wrap(
  text: string,
  style: TextStyle,
  maxWidth: number,
  measure: Measure,
  maxLines = Infinity,
): WrappedText {
  const fits = (line: string) => measure(line.trim(), style) <= maxWidth;
  const lines: string[] = [];
  let line = '';
  let isCut = false;
  const words = text.trim().split(/(?<=\s)/);
  for (const word of words.flatMap((part) => (fits(part) ? [part] : part.split(/(?<=-)/)))) {
    if (fits(line + word)) {
      line += word;
      continue;
    }
    if (line) lines.push(line.trim());
    line = '';
    for (const character of word) {
      if (line && !fits(line + character)) {
        lines.push(line.trim());
        line = '';
        isCut = true;
      }
      line += character;
    }
  }
  if (line.trim()) lines.push(line.trim());
  if (lines.length <= maxLines) return { lines, isCut };

  let last = lines[maxLines - 1] as string;
  while (last && !fits(`${last}…`)) last = last.slice(0, -1).trimEnd();
  return { lines: [...lines.slice(0, maxLines - 1), `${last}…`], isCut: true };
}
