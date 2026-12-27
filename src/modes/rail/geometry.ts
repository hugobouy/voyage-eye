import type { LngLat } from '../../core/journey.ts';

const RADIANS_PER_DEGREE = Math.PI / 180;
export const METRES_PER_DEGREE = 111_195;

/** Metres. Treats the Earth as flat between the two points, which is accurate enough for neighbouring points. */
export function distance(a: LngLat, b: LngLat): number {
  const middleLatitude = ((a[1] + b[1]) / 2) * RADIANS_PER_DEGREE;
  return Math.hypot((a[0] - b[0]) * Math.cos(middleLatitude), a[1] - b[1]) * METRES_PER_DEGREE;
}

/** Compass direction from `a` to `b`, in degrees. */
export function heading(a: LngLat, b: LngLat): number {
  const east = (b[0] - a[0]) * Math.cos(a[1] * RADIANS_PER_DEGREE);
  return Math.atan2(east, b[1] - a[1]) / RADIANS_PER_DEGREE;
}

/** Angle between two headings, from 0 (straight on) to 180 (back). */
export function turnAngle(from: number, to: number): number {
  return Math.abs(((((to - from) % 360) + 540) % 360) - 180);
}

export function lineLength(line: LngLat[]): number {
  let length = 0;
  line.forEach((point, i) => {
    const previous = line[i - 1];
    if (previous) length += distance(previous, point);
  });
  return length;
}

/** Cuts a line into equal parts no longer than `maxLength` metres, adding points on straight stretches. */
export function splitLine(line: LngLat[], maxLength: number): LngLat[][] {
  const [first, ...others] = line;
  const count = Math.ceil(lineLength(line) / maxLength);
  if (!first || count <= 1) return [line];
  const partLength = lineLength(line) / count;

  const parts: LngLat[][] = [];
  let part = [first];
  let position = first;
  let missing = partLength;
  for (const next of others) {
    let step = distance(position, next);
    // The last part takes whatever remains, so rounding never leaves a tiny extra one.
    while (step >= missing && parts.length < count - 1) {
      const ratio = missing / step;
      position = [position[0] + (next[0] - position[0]) * ratio, position[1] + (next[1] - position[1]) * ratio];
      parts.push([...part, position]);
      part = [position];
      step = distance(position, next);
      missing = partLength;
    }
    // When the cut falls exactly on `next`, it is already the start of the new part.
    if (step > 0) part.push(next);
    missing -= step;
    position = next;
  }
  parts.push(part);
  return parts;
}
