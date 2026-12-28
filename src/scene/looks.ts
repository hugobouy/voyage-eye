/** The colours of the video, as #rrggbb. What is optional is not drawn. */
export interface Look {
  /** For the user. */
  label: string;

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

/** To add a look, add it here: the page lists them all, in this order. */
export const LOOKS = {
  atlas: {
    label: 'Atlas',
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
    land: '#cbdcae',
    water: '#9cc6dc',
    border: '#7d8a6c',
    wood: '#a3c387',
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
    land: '#1d4e89',
    water: '#163c6b',
    border: '#7fa6d1',
    wood: '#1a477d',
    ice: '#3a6aa3',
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
