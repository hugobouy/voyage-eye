import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import { COLOURS } from './colours.ts';

/**
 * Keeps only land, water, woods and country borders of the OpenFreeMap "positron" style, in our colours. Without
 * labels, images and dashes, nothing in it depends on time, so MapLibre needs no clock of our own.
 */
export function atlasStyle(style: StyleSpecification): StyleSpecification {
  const layers = style.layers.flatMap((layer) => recolour(layer) ?? []);
  const used = new Set(layers.map((layer) => 'source' in layer && layer.source));
  return {
    version: style.version,
    // MapLibre waits for every source, used or not. One that needs no request of its own, like the relief, only starts
    // when the browser paints the page, which never happens in a hidden tab.
    sources: Object.fromEntries(Object.entries(style.sources).filter(([id]) => used.has(id))),
    // A change of zoom must show at once.
    transition: { duration: 0, delay: 0 },
    layers,
  };
}

function recolour(layer: LayerSpecification): LayerSpecification | null {
  if (layer.id === 'background' && layer.type === 'background') {
    return { ...layer, paint: { 'background-color': COLOURS.land } };
  }
  if (layer.id === 'water' && layer.type === 'fill') return { ...layer, paint: { 'fill-color': COLOURS.water } };
  if (layer.id === 'landcover_wood' && layer.type === 'fill') {
    // Woods fade in as the camera gets closer: from far away they are only specks.
    return {
      ...layer,
      minzoom: 8,
      paint: { 'fill-color': COLOURS.wood, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0, 10, 1] },
    };
  }
  if (layer.id === 'boundary_2' && layer.type === 'line') {
    return { ...layer, paint: { 'line-color': COLOURS.border, 'line-width': 2.5 } };
  }
  return null;
}
