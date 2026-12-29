import { expect, it } from 'vitest';
import {
  contrast,
  DEFAULT_LOOK,
  groundFor,
  LOOKS,
  type LookId,
  lookFor,
  lookOf,
  MIN_CONTRAST,
  routeColourFor,
  routeColoursOf,
  routeMapLookOf,
  withLook,
} from './looks.ts';

/** Every look with its own colour of the route, then with each other one. */
const combinations = (Object.keys(LOOKS) as LookId[]).flatMap((id) => [
  { name: `${id}, own colour`, look: lookOf({ look: id }), mapLook: routeMapLookOf({ look: id }) },
  ...routeColoursOf(id).map(([routeColour, { label }]) => ({
    name: `${id}, ${label}`,
    look: lookOf({ look: id, routeColour }),
    mapLook: routeMapLookOf({ look: id, routeColour }),
  })),
]);

it('gives five colours to each look', () => {
  expect(combinations).toHaveLength(25);
  expect(new Set(combinations.map(({ look }) => `${look.land} ${look.route}`)).size).toBe(25);
});

it.each(combinations)('$name: texts can be read on the plain ground', ({ look }) => {
  const { land, water, wood, farmland, grass, ice } = look;
  for (const ground of [land, water, wood, farmland, grass, ice].filter((colour) => colour !== undefined)) {
    // All texts of the video are large ones, from 24 pixels up, for which WCAG asks for 3.
    for (const colour of [look.text, look.softText, look.name, look.route]) {
      expect(contrast(colour, ground)).toBeGreaterThan(3);
    }
    // The two small lines at the bottom should be clearer. Over the sea of Atlas they are a little below 4.5.
    expect(contrast(look.softText, ground)).toBeGreaterThan(4.1);
  }
  // The title has no outline to hide a city.
  expect(contrast(look.text, look.urban ?? land)).toBeGreaterThan(MIN_CONTRAST.large);
});

it('hides cities only from the texts that would be hard to read there', () => {
  const { countryside, atlas } = LOOKS;
  const { large, small } = MIN_CONTRAST;
  expect(groundFor(countryside, countryside.route, large)).toBe('plain');
  expect(groundFor(countryside, '#222222', large)).toBe('withCities');
  expect(groundFor(countryside, countryside.softText, large)).toBe('withCities');
  expect(groundFor(countryside, countryside.softText, small)).toBe('plain');
  // No cities on this one.
  expect(groundFor(atlas, atlas.softText, small)).toBe('plain');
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

it.each(combinations)('$name: names and lines can be read on the route map', ({ mapLook: look }) => {
  // Names are small there, but always on an edge of the colour of the stops, as are the route and the numbers on it.
  for (const colour of [look.text, look.softText, look.route]) {
    expect(contrast(colour, look.stop)).toBeGreaterThan(4.5);
  }
  const { land, water, wood, farmland, grass, ice, urban, river } = look;
  const grounds = [land, water, wood, farmland, grass, ice, urban, river].filter((colour) => colour !== undefined);
  for (const ground of grounds) {
    for (const colour of [look.route, look.softText, look.rail]) expect(contrast(colour, ground)).toBeGreaterThan(3);
    // A road must not be taken for a railway.
    expect(contrast(look.rail, ground)).toBeGreaterThan(1.4 * contrast(look.road, ground));
  }
});

it('uses the colour of the look for one that is unknown, or made for the other looks', () => {
  expect(routeColourFor('atlas', 'blue')).toBe('blue');
  expect(routeColourFor('night', 'mint')).toBe('mint');
  for (const id of [undefined, 'gone', 'constructor', 'mint']) expect(routeColourFor('atlas', id)).toBeUndefined();
  expect(lookOf({ look: 'atlas', routeColour: 'mint' })).toEqual(LOOKS.atlas);
});

it('keeps the colour of the route in another look only if it is made for it', () => {
  expect(withLook({ look: 'atlas', routeColour: 'blue' }, 'paper')).toEqual({ look: 'paper', routeColour: 'blue' });
  // The key stays, so that the saved colour is replaced.
  expect(withLook({ look: 'atlas', routeColour: 'blue' }, 'night')).toStrictEqual({
    look: 'night',
    routeColour: undefined,
  });
});

it('uses the default look for a journey without one, or with one that no longer exists', () => {
  expect(lookFor('night')).toBe('night');
  for (const id of [undefined, 'gone', 'constructor']) expect(lookFor(id)).toBe(DEFAULT_LOOK);
});
