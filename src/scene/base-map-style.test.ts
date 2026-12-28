import type { StyleSpecification } from 'maplibre-gl';
import { expect, it } from 'vitest';
import { layersAbove, mapStyle } from './base-map-style.ts';
import { LOOKS, type Look } from './looks.ts';

const style: StyleSpecification = {
  version: 8,
  sprite: 'https://example.org/sprite',
  sources: {
    relief: { type: 'raster', tiles: ['https://example.org/{z}/{x}/{y}.png'] },
    openmaptiles: { type: 'vector', url: 'https://example.org/planet' },
  },
  layers: [
    { id: 'background', type: 'background' },
    { id: 'relief', type: 'raster', source: 'relief' },
    { id: 'water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water' },
    { id: 'boundary_2', type: 'line', source: 'openmaptiles', 'source-layer': 'boundary' },
    { id: 'label_city', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place' },
  ],
};

it('keeps only the wanted layers, and the source they need', () => {
  const { layers, sources, sprite } = mapStyle(style, LOOKS.atlas);
  expect(layers.map(({ id }) => id)).toEqual(['background', 'wood', 'water', 'boundary_2']);
  // MapLibre never finishes loading a source that nothing uses while the tab is hidden.
  expect(Object.keys(sources)).toEqual(['openmaptiles']);
  expect(sprite).toBeUndefined();
});

it('draws cities and rivers over the countryside, and water over both', () => {
  const ids = mapStyle(style, LOOKS.countryside).layers.map(({ id }) => id);
  const ground = ['background', 'farmland', 'grass', 'wood', 'ice', 'water'];
  expect(ids).toEqual([...ground, 'urban', 'river', 'water-over-details', 'boundary_2']);
});

it('copies the plain ground before the first detail, and the one with cities before the borders', () => {
  const aboveIn = (look: Look) => layersAbove(mapStyle(style, look).layers);
  expect(aboveIn(LOOKS.countryside)).toEqual({ plain: 'urban', withCities: 'boundary_2' });
  // Neither cities nor rivers.
  expect(aboveIn(LOOKS.atlas)).toEqual({ plain: 'boundary_2', withCities: 'boundary_2' });
  expect(layersAbove([])).toEqual({ plain: undefined, withCities: undefined });
});
