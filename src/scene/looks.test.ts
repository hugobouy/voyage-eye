import { expect, it } from 'vitest';
import {
  contrast,
  DEFAULT_LOOK,
  edgeOver,
  LOOKS,
  type LookId,
  lookFor,
  lookOf,
  MIN_CONTRAST,
  routeColourFor,
  routeColoursOf,
} from './looks.ts';

/** Every look with its own colour of the route, then with each other one. */
const combinations = (Object.keys(LOOKS) as LookId[]).flatMap((id) => [
  { name: `${id}, own colour`, look: lookOf({ look: id }) },
  ...routeColoursOf(id).map(([routeColour, { label }]) => ({
    name: `${id}, ${label}`,
    look: lookOf({ look: id, routeColour }),
  })),
]);

it('gives five colours to each look', () => {
  expect(combinations).toHaveLength(25);
  expect(new Set(combinations.map(({ look }) => `${look.land} ${look.route}`)).size).toBe(25);
});

it.each(combinations)('$name: texts can be read on land and water', ({ look }) => {
  for (const ground of [look.land, look.water]) {
    // All texts of the video are large ones, from 24 pixels up, for which WCAG asks for 3.
    for (const colour of [look.text, look.softText, look.name, look.route]) {
      expect(contrast(colour, ground)).toBeGreaterThan(3);
    }
  }
});

it.each(combinations)('$name: texts can be read over a city, with an edge if they need one', ({ look }) => {
  const { large, small } = MIN_CONTRAST;
  for (const [colour, minimum] of [
    [look.text, large],
    [look.route, large],
    [look.softText, large],
    [look.softText, small],
  ] as const) {
    const edge = edgeOver(look, colour, minimum);
    expect(contrast(colour, edge ?? look.urban ?? look.land)).toBeGreaterThan(minimum);
  }
  // The title is drawn without.
  expect(edgeOver(look, look.text, large)).toBeUndefined();
});

it('gives an edge only where the colour needs one', () => {
  const { large, small } = MIN_CONTRAST;
  expect(edgeOver(LOOKS.countryside, LOOKS.countryside.route, large)).toBe(LOOKS.countryside.land);
  expect(edgeOver(LOOKS.countryside, '#222222', large)).toBeUndefined();
  expect(edgeOver(LOOKS.countryside, LOOKS.countryside.softText, large)).toBeUndefined();
  expect(edgeOver(LOOKS.countryside, LOOKS.countryside.softText, small)).toBe(LOOKS.countryside.land);
  // No cities on this one.
  expect(edgeOver(LOOKS.atlas, LOOKS.atlas.softText, small)).toBeUndefined();
});

it.each(combinations)('$name: the icon stands out on its dot, and the dot on the map', ({ look }) => {
  expect(contrast(look.stop, look.route)).toBeGreaterThan(4.5);
  for (const ground of [look.land, look.water]) expect(contrast(look.route, ground)).toBeGreaterThan(3);
});

it.each(combinations)('$name: the line ahead can be seen, but not taken for the line travelled', ({ look }) => {
  // The least that the looks approved by the owner have. The width of the two lines differs as well.
  expect(contrast(look.routeAhead, look.land)).toBeGreaterThan(1.9);
  expect(contrast(look.routeAhead, look.water)).toBeGreaterThan(1.3);
  expect(contrast(look.route, look.routeAhead)).toBeGreaterThan(1.3);
});

it('uses the colour of the look for one that is unknown, or made for the other looks', () => {
  expect(routeColourFor('atlas', 'blue')).toBe('blue');
  expect(routeColourFor('night', 'mint')).toBe('mint');
  for (const id of [undefined, 'gone', 'constructor', 'mint']) expect(routeColourFor('atlas', id)).toBeUndefined();
  expect(lookOf({ look: 'atlas', routeColour: 'mint' })).toEqual(LOOKS.atlas);
});

it('uses the default look for a journey without one, or with one that no longer exists', () => {
  expect(lookFor('night')).toBe('night');
  for (const id of [undefined, 'gone', 'constructor']) expect(lookFor(id)).toBe(DEFAULT_LOOK);
});
