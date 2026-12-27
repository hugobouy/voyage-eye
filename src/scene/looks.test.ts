import { expect, it } from 'vitest';
import { LOOKS, type Look } from './looks.ts';

/** From 1 to 21, as WCAG defines it. */
function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

function luminance(colour: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const value = Number.parseInt(colour.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

it.each(Object.values<Look>(LOOKS))('$label: texts can be read on land and water', (look) => {
  for (const ground of [look.land, look.water]) {
    // All texts of the video are large ones, from 24 pixels up, for which WCAG asks for 3.
    for (const colour of [look.text, look.softText, look.name, look.route]) {
      expect(contrast(colour, ground)).toBeGreaterThan(3);
    }
  }
});

it.each(Object.values<Look>(LOOKS))('$label: the icon stands out on its dot, and the dot on the map', (look) => {
  expect(contrast(look.stop, look.route)).toBeGreaterThan(4.5);
  for (const ground of [look.land, look.water]) expect(contrast(look.route, ground)).toBeGreaterThan(3);
});
