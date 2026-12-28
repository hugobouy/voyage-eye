import { lerp } from './easing.ts';

/** The colours of the video, as #rrggbb. What is optional is not drawn. */
export interface Look {
  /** For the user. */
  label: string;
  /** Which other colours the route can have. */
  tone: keyof typeof ROUTE_COLOURS;
  /** The name of the colour of its own route, for the user. */
  routeLabel: string;

  // The map.
  land: string;
  water: string;
  border: string;
  wood: string;
  farmland?: string;
  grass?: string;
  ice?: string;
  /** Built-up areas. */
  urban?: string;
  river?: string;
  /**
   * Zoom levels between which woods, farmland and grass appear. The map has almost none of them below zoom 7: starting
   * lower would make them vanish at once when the camera pulls back.
   */
  countrysideFade: [start: number, end: number];

  // What is drawn over it.
  /** Names of towns. */
  name: string;
  text: string;
  softText: string;
  route: string;
  routeAhead: string;
  stop: string;
}

/**
 * The colours the user can give to the route, besides that of the look. A test checks each on every look of its tone. The
 * ids are saved with the journeys.
 */
const ROUTE_COLOURS = {
  light: {
    blue: { label: 'Blue', route: '#1f4fa8' },
    green: { label: 'Green', route: '#1c6b45' },
    purple: { label: 'Purple', route: '#6b3fa0' },
    black: { label: 'Black', route: '#222222' },
  },
  dark: {
    white: { label: 'White', route: '#ffffff' },
    coral: { label: 'Coral', route: '#ff9a82' },
    'sky-blue': { label: 'Sky blue', route: '#8fe3f0' },
    mint: { label: 'Mint', route: '#a5ecb8' },
  },
} satisfies Record<string, Record<string, RouteColour>>;

interface RouteColour {
  /** For the user. */
  label: string;
  route: string;
}

export type RouteColourId = keyof (typeof ROUTE_COLOURS)['light'] | keyof (typeof ROUTE_COLOURS)['dark'];

/** On the lighter land of Blueprint, the icon would not stand out enough on the usual coral. This one is paler. */
const BLUEPRINT_CORAL = '#ffaa96';
/** The line ahead is this far from the colour of the route to that of the land. */
const AHEAD = 0.5;

/** To add a look, add it here: the page lists them all, in this order. */
export const LOOKS = {
  atlas: {
    label: 'Atlas',
    tone: 'light',
    routeLabel: 'Deep red',
    land: '#efe6d2',
    water: '#a9c5c9',
    border: '#a89a7c',
    wood: '#e0dcbf',
    countrysideFade: [8, 10],
    name: '#6b5f49',
    text: '#2d261b',
    softText: '#5e523d',
    route: '#9c2f1f',
    routeAhead: '#c99f86',
    stop: '#fffaf0',
  },
  countryside: {
    label: 'Countryside',
    tone: 'light',
    routeLabel: 'Red',
    land: '#cbdcae',
    water: '#9cc6dc',
    border: '#7d8a6c',
    wood: '#a7c68c',
    farmland: '#d6e2b8',
    grass: '#c2d8a2',
    ice: '#f4f8f6',
    urban: '#9b9e98',
    river: '#8fbcd4',
    countrysideFade: [7.05, 8.4],
    name: '#4a5442',
    text: '#1d2619',
    softText: '#3c4836',
    route: '#c42a1c',
    routeAhead: '#a4705a',
    stop: '#ffffff',
  },
  night: {
    label: 'Night',
    tone: 'dark',
    routeLabel: 'Yellow',
    land: '#131a26',
    water: '#0a111c',
    border: '#3f4c62',
    wood: '#101f24',
    ice: '#1f2a38',
    urban: '#8a6636',
    river: '#0b1a2c',
    countrysideFade: [7.05, 8.4],
    name: '#a9b4c6',
    text: '#f5f1e6',
    softText: '#c0c8d6',
    route: '#ffd35c',
    routeAhead: '#8d8a80',
    stop: '#131a26',
  },
  paper: {
    label: 'Paper',
    tone: 'light',
    routeLabel: 'Red',
    land: '#fbfbf9',
    water: '#dfe6e9',
    border: '#b4b4b0',
    wood: '#f0f1ed',
    urban: '#d3d3cf',
    river: '#d5dde1',
    countrysideFade: [7.05, 8.4],
    name: '#6a6a67',
    text: '#161616',
    softText: '#525250',
    route: '#d8281c',
    routeAhead: '#e0aaa3',
    stop: '#ffffff',
  },
  blueprint: {
    label: 'Blueprint',
    tone: 'dark',
    routeLabel: 'Yellow',
    land: '#1d4e89',
    water: '#163c6b',
    border: '#7fa6d1',
    wood: '#1a477d',
    ice: '#37669e',
    urban: '#5f8fc4',
    river: '#163e6e',
    countrysideFade: [7.05, 8.4],
    name: '#bcd3ec',
    text: '#ffffff',
    softText: '#d5e4f4',
    route: '#ffd84d',
    routeAhead: '#7ba3cf',
    stop: '#1d4e89',
  },
} satisfies Record<string, Look>;

export type LookId = keyof typeof LOOKS;

export const DEFAULT_LOOK: LookId = 'atlas';

/** The look with this id. A saved journey can have none, or one that no longer exists. */
export const lookFor = (id: string | undefined): LookId =>
  id !== undefined && Object.hasOwn(LOOKS, id) ? (id as LookId) : DEFAULT_LOOK;

/** What the route can have instead of the colour of the look, in the order of the page. */
export function routeColoursOf(look: LookId): [RouteColourId, RouteColour][] {
  const colours = Object.entries(ROUTE_COLOURS[LOOKS[look].tone]) as [RouteColourId, RouteColour][];
  return colours.map(([id, colour]) => [
    id,
    look === 'blueprint' && id === 'coral' ? { ...colour, route: BLUEPRINT_CORAL } : colour,
  ]);
}

/** The colour with this id, if this look can have it. Otherwise none, which means the colour of the look. */
export const routeColourFor = (look: LookId, id: string | undefined): RouteColourId | undefined =>
  routeColoursOf(look).find(([other]) => other === id)?.[0];

/** What the user chose for a journey. */
export interface LookChoice {
  look: LookId;
  routeColour?: RouteColourId;
}

/** What is chosen after a change of look: the other colours are made for light looks or for dark ones, and stay within these. */
export const withLook = ({ routeColour }: LookChoice, look: LookId): LookChoice => ({
  look,
  routeColour: routeColourFor(look, routeColour),
});

/** The colours of a video: those of its look, with the chosen one for the route. */
export function lookOf({ look, routeColour }: LookChoice): Look {
  const colours: Look = LOOKS[look];
  const chosen = routeColoursOf(look).find(([id]) => id === routeColour)?.[1];
  if (!chosen) return colours;
  return { ...colours, route: chosen.route, routeAhead: mix(chosen.route, colours.land, AHEAD) };
}

/** The route map also shows railways and roads, which the video has not. */
export interface RouteMapLook extends Look {
  rail: string;
  road: string;
}

/**
 * What differs on the route map. The user comes close, where a city fills the whole map: built-up areas are paler than in
 * the video, or lines and names could not be read on them.
 */
const ROUTE_MAP_COLOURS = {
  atlas: { urban: '#e6dac2', rail: '#75654a', road: '#fffaf0' },
  countryside: { urban: '#d3d6cc', wood: '#b2cd99', river: '#9cc6dc', rail: '#5a6650', road: '#ffffff' },
  night: { urban: '#2b2722', rail: '#7787a0', road: '#34405a' },
  paper: { urban: '#ededea', rail: '#7c7c79', road: '#d6d6d2' },
  blueprint: { urban: '#29598f', rail: '#a5c3e2', road: '#4377b0' },
} satisfies Record<LookId, Partial<Look> & Pick<RouteMapLook, 'rail' | 'road'>>;

/** The colours of the route map: those of the video, except the ones above. */
export const routeMapLookOf = (choice: LookChoice): RouteMapLook => ({
  ...lookOf(choice),
  ...ROUTE_MAP_COLOURS[choice.look],
});

/** The colour at `share` of the way from one to the other. */
function mix(from: string, to: string, share: number): string {
  const parts = [1, 3, 5].map((start) => {
    const [a, b] = [from, to].map((colour) => Number.parseInt(colour.slice(start, start + 2), 16)) as [number, number];
    return Math.round(lerp(a, b, share))
      .toString(16)
      .padStart(2, '0');
  });
  return `#${parts.join('')}`;
}

/** What the outlines of texts are made of: the map without what disturbs. */
export interface Grounds {
  /** Without cities, rivers and borders. */
  plain: CanvasPattern;
  /** Only without borders. */
  withCities: CanvasPattern;
}

/** The least contrast of a text: less for the large ones than for the two small lines at the bottom. */
export const MIN_CONTRAST = { large: 3, small: 4.5 };

/** The ground for the outline of a text. It hides cities only from a text that would be hard to read there, because it can be seen in a large one. */
export const groundFor = ({ urban }: Look, colour: string, minimum: number): keyof Grounds =>
  urban && contrast(colour, urban) >= minimum ? 'withCities' : 'plain';

/** From 1 to 21, as WCAG defines it. */
export function contrast(a: string, b: string): number {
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
