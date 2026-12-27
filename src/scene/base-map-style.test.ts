import type { StyleSpecification } from 'maplibre-gl';
import { expect, it } from 'vitest';
import { atlasStyle } from './base-map-style.ts';

it('keeps only the wanted layers, and the sources they need', () => {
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
  const { layers, sources, sprite } = atlasStyle(style);
  expect(layers.map(({ id }) => id)).toEqual(['background', 'water']);
  // MapLibre never finishes loading a source that nothing uses while the tab is hidden.
  expect(Object.keys(sources)).toEqual(['openmaptiles']);
  expect(sprite).toBeUndefined();
});
