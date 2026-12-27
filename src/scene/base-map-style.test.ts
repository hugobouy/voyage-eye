import type { StyleSpecification } from 'maplibre-gl';
import { expect, it } from 'vitest';
import { mapStyle } from './base-map-style.ts';
import { LOOKS } from './looks.ts';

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
    { id: 'label_city', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place' },
  ],
};

it('keeps only the wanted layers, and the source they need', () => {
  const { layers, sources, sprite } = mapStyle(style, LOOKS.atlas);
  expect(layers.map(({ id }) => id)).toEqual(['background', 'wood', 'water']);
  // MapLibre never finishes loading a source that nothing uses while the tab is hidden.
  expect(Object.keys(sources)).toEqual(['openmaptiles']);
  expect(sprite).toBeUndefined();
});

it('draws cities over the countryside, and water over both', () => {
  const ids = mapStyle(style, LOOKS.countryside).layers.map(({ id }) => id);
  expect(ids).toEqual(['background', 'farmland', 'grass', 'wood', 'ice', 'urban', 'river', 'water']);
});
