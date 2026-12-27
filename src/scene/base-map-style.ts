import type { FilterSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import type { Look } from './looks.ts';

/** The map data, as OpenFreeMap names it in its styles. Its layers: https://openmaptiles.org/schema */
export const SOURCE = 'openmaptiles';

const URBAN = ['residential', 'suburb', 'quarter', 'neighbourhood', 'commercial', 'industrial', 'retail'];

/**
 * Draws land, water and country borders like the OpenFreeMap "positron" style, with the countryside and the cities, in
 * the colours of a look. Without labels, images and dashes, nothing in it depends on time, so MapLibre needs no clock
 * of our own.
 */
export function mapStyle(style: StyleSpecification, look: Look): StyleSpecification {
  const source = style.sources[SOURCE];
  if (!source) throw new Error(`The map style has no source "${SOURCE}"`);
  const [fadeStart, fadeEnd] = look.countrysideFade;
  const countryside = {
    minzoom: fadeStart,
    opacity: ['interpolate', ['linear'], ['zoom'], fadeStart, 0, fadeEnd, 1],
  } as const;

  return {
    version: style.version,
    // MapLibre waits for every source, used or not. One that needs no request of its own, like the relief, only starts
    // when the browser paints the page, which never happens in a hidden tab.
    sources: { [SOURCE]: source },
    // A change of zoom must show at once.
    transition: { duration: 0, delay: 0 },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': look.land } },
      ...area('farmland', 'landcover', isClass('farmland'), look.farmland, countryside),
      ...area('grass', 'landcover', isClass('grass'), look.grass, countryside),
      ...area('wood', 'landcover', isClass('wood'), look.wood, countryside),
      ...area('ice', 'landcover', isClass('ice'), look.ice),
      ...area('urban', 'landuse', isClass(...URBAN), look.urban),
      ...rivers(look.river),
      ...style.layers.flatMap((layer) => recolour(layer, look) ?? []),
    ],
  };
}

function isClass(...classes: string[]): FilterSpecification {
  return ['in', ['get', 'class'], ['literal', classes]];
}

function area(
  id: string,
  sourceLayer: string,
  filter: FilterSpecification,
  colour: string | undefined,
  fade?: { minzoom: number; opacity: readonly unknown[] },
): LayerSpecification[] {
  if (!colour) return [];
  const layer = {
    id,
    type: 'fill',
    source: SOURCE,
    'source-layer': sourceLayer,
    filter,
    ...(fade && { minzoom: fade.minzoom }),
    paint: { 'fill-color': colour, ...(fade && { 'fill-opacity': fade.opacity }) },
  };
  return [layer as LayerSpecification];
}

function rivers(colour: string | undefined): LayerSpecification[] {
  if (!colour) return [];
  return [
    {
      id: 'river',
      type: 'line',
      source: SOURCE,
      'source-layer': 'waterway',
      filter: isClass('river'),
      paint: { 'line-color': colour, 'line-width': 1.6 },
    },
  ];
}

/** Water and borders keep the filters of the style: tunnels, claims and borders at sea are left out. */
function recolour(layer: LayerSpecification, look: Look): LayerSpecification | null {
  if (layer.id === 'water' && layer.type === 'fill') return { ...layer, paint: { 'fill-color': look.water } };
  if (layer.id === 'boundary_2' && layer.type === 'line') {
    return { ...layer, paint: { 'line-color': look.border, 'line-width': 2.5 } };
  }
  return null;
}
