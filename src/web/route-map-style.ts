import type {
  FilterSpecification,
  GeoJSONSourceSpecification,
  LayerSpecification,
  StyleSpecification,
} from 'maplibre-gl';
import type { CSSProperties } from 'react';
import { mapStyle, SOURCE } from '../scene/base-map-style.ts';
import type { RouteMapLook } from '../scene/looks.ts';

// The style of the route map: the ground of the video, then what one needs to find one's way (roads, railways, names),
// then the journey. Legs are told apart by their width and pattern, never by colour alone.

export type GeoJSONData = GeoJSONSourceSpecification['data'];

/** What is drawn of the journey. */
interface Drawn {
  lines: GeoJSONData;
  stations: GeoJSONData;
  /** Only a train follows railways. */
  hasRailways: boolean;
}

/** Pixels. The edge is on each side of the line, and the core is the hollow inside of a line being found again. */
const SELECTED = { width: 5, edge: 2, core: 2 };
const OTHER = { width: 3, edge: 1.5, core: 1.2 };
/** Pixels of line and gap, for a line as wide as the selected one. Its round ends make each dash one width longer. */
const DASH = [1.5, 2.5];

/** Platforms and squares are areas, whose outline would be drawn. */
const IS_LINE: FilterSpecification = ['==', ['geometry-type'], 'LineString'];

/** @param style the style of OpenFreeMap, for its sources, its letters and its rules for names */
export function routeMapStyle(style: StyleSpecification, look: RouteMapLook, drawn: Drawn): StyleSpecification {
  const ground = mapStyle(style, look);
  return {
    ...ground,
    glyphs: style.glyphs,
    sources: {
      ...ground.sources,
      routes: { type: 'geojson', data: drawn.lines },
      calls: { type: 'geojson', data: drawn.stations },
    },
    layers: [
      ...ground.layers.map(thinBorder),
      ...roads(look),
      railways(look, drawn.hasRailways),
      // The selected leg last, so above the others.
      ...legLines(false, look),
      ...legLines(true, look),
      ...style.layers.flatMap((layer) => name(layer, look) ?? []),
      stations(look),
      // Where names are too close to each other, the last layer comes first, and in it the lowest priority.
      stationNames(false, look),
      stationNames(true, look),
    ],
  };
}

/** For what is on the map without being drawn by it: via points, focus and messages. Also for the stops in the column. Used in theme.scss. */
export const mapColours = (look: RouteMapLook) =>
  ({
    '--map-ground': look.stop,
    '--map-text': look.text,
    '--map-soft-text': look.softText,
    '--map-route': look.route,
  }) as CSSProperties;

/** In the video a border is as wide as a leg is here. */
function thinBorder(layer: LayerSpecification): LayerSpecification {
  if (layer.id !== 'boundary_2' || layer.type !== 'line') return layer;
  return { ...layer, paint: { ...layer.paint, 'line-width': 1.5 } };
}

function roads(look: RouteMapLook): LayerSpecification[] {
  const road = (id: string, classes: string[], minzoom: number, widths: [zoom: number, width: number][]) =>
    ({
      id,
      type: 'line',
      source: SOURCE,
      'source-layer': 'transportation',
      minzoom,
      filter: ['all', IS_LINE, ['in', ['get', 'class'], ['literal', classes]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': look.road,
        'line-width': ['interpolate', ['exponential', 1.4], ['zoom'], ...widths.flat()],
      },
    }) as LayerSpecification;
  return [
    road('road-minor', ['minor'], 12, [
      [12, 0.5],
      [14, 2],
      [20, 20],
    ]),
    road('road-major', ['trunk', 'primary', 'secondary', 'tertiary'], 8, [
      [8, 0.6],
      [13, 3],
      [20, 26],
    ]),
    road('road-motorway', ['motorway'], 5, [
      [5, 0.8],
      [9, 2],
      [13, 4.5],
      [20, 34],
    ]),
  ];
}

/** The tiles have railways from zoom 8. */
const railways = (look: RouteMapLook, isVisible: boolean): LayerSpecification => ({
  id: 'rail',
  type: 'line',
  source: SOURCE,
  'source-layer': 'transportation',
  filter: ['all', IS_LINE, ['==', ['get', 'class'], 'rail'], ['!', ['has', 'service']]],
  layout: { visibility: isVisible ? 'visible' : 'none' },
  paint: { 'line-color': look.rail, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1, 13, 1.5] },
});

function legLines(isSelected: boolean, look: RouteMapLook): LayerSpecification[] {
  const { width, edge, core } = isSelected ? SELECTED : OTHER;
  const colour = isSelected ? look.route : look.softText;
  const line = (
    part: string,
    colour: string,
    lineWidth: number,
    { isIndicative, isOutdated }: { isIndicative?: boolean; isOutdated?: boolean } = {},
  ) => {
    const filter = [
      'all',
      ['==', ['get', 'isSelected'], isSelected],
      ...(isIndicative === undefined ? [] : [['==', ['get', 'isIndicative'], isIndicative]]),
      ...(isOutdated ? [['get', 'isOutdated']] : []),
    ];
    return {
      id: `${isSelected ? 'selected' : 'other'}-${part}`,
      type: 'line',
      source: 'routes',
      filter: filter as FilterSpecification,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': colour,
        'line-width': lineWidth,
        // MapLibre counts dashes in widths of the line. The core must have the same dashes as the line around it.
        ...(isIndicative && { 'line-dasharray': DASH.map((length) => (length * width) / lineWidth) }),
      },
    } as LayerSpecification;
  };

  return [
    // Under dashes too, where it keeps their gaps clear of roads and railways.
    line('edge', look.stop, width + 2 * edge),
    ...[false, true].flatMap((isIndicative) => {
      const pattern = isIndicative ? 'dashed' : 'solid';
      return [
        line(pattern, colour, width, { isIndicative }),
        line(`${pattern}-core`, look.stop, core, { isIndicative, isOutdated: true }),
      ];
    }),
  ];
}

const stations = (look: RouteMapLook): LayerSpecification => ({
  id: 'calls',
  type: 'circle',
  source: 'calls',
  // The first stations of the list above the others.
  layout: { 'circle-sort-key': ['-', ['get', 'priority']] },
  paint: {
    'circle-radius': ['case', ['get', 'isOnSelected'], 5, 3.5],
    'circle-color': look.stop,
    'circle-stroke-color': ['case', ['get', 'isOnSelected'], look.text, look.softText],
    'circle-stroke-width': 2,
  },
});

const stationNames = (isOnSelected: boolean, look: RouteMapLook): LayerSpecification => ({
  id: isOnSelected ? 'selected-names' : 'other-names',
  type: 'symbol',
  source: 'calls',
  filter: ['==', ['get', 'isOnSelected'], isOnSelected],
  layout: {
    'text-field': ['get', 'name'],
    'text-font': ['Noto Sans Bold'],
    'text-size': isOnSelected ? 14 : 12,
    // The other lines are thin: names above or below hide less of a short crossing to the west or the east.
    'text-variable-anchor': isOnSelected ? ['left', 'right', 'top', 'bottom'] : ['top', 'bottom', 'left', 'right'],
    'text-radial-offset': 0.8,
    'text-justify': 'auto',
    'symbol-sort-key': ['get', 'priority'],
  },
  paint: {
    'text-color': isOnSelected ? look.text : look.softText,
    'text-halo-color': look.stop,
    'text-halo-width': 2,
  },
});

/** The names of the style without its images, which are black. Numbers of roads need one, so they are left out. */
function name(layer: LayerSpecification, look: RouteMapLook): LayerSpecification | null {
  if (layer.type !== 'symbol' || layer.id.includes('shield')) return null;
  const layout = Object.fromEntries(Object.entries(layer.layout ?? {}).filter(([key]) => !key.startsWith('icon-')));
  const isStrong = /^label_(city|country)/.test(layer.id);
  return {
    ...layer,
    layout,
    paint: {
      'text-color': isStrong ? look.text : look.softText,
      'text-halo-color': look.stop,
      'text-halo-width': 1.5,
    },
  };
}
