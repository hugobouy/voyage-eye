import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import { expect, it } from 'vitest';
import { LOOKS, type LookId, routeMapLookOf } from '../scene/looks.ts';
import { routeMapStyle } from './route-map-style.ts';

const base: StyleSpecification = {
  version: 8,
  sprite: 'https://example.org/sprite',
  glyphs: 'https://example.org/{fontstack}/{range}.pbf',
  sources: { openmaptiles: { type: 'vector', url: 'https://example.org/planet' } },
  layers: [
    { id: 'background', type: 'background' },
    { id: 'water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water' },
    {
      id: 'label_city',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      layout: { 'icon-image': 'circle', 'text-field': ['get', 'name'] },
    },
    { id: 'highway-shield-non-us', type: 'symbol', source: 'openmaptiles', 'source-layer': 'transportation_name' },
  ],
};
const nothing = { type: 'FeatureCollection' as const, features: [] };
const styleFor = (look: LookId, hasRailways = true) =>
  routeMapStyle(base, routeMapLookOf({ look }), { lines: nothing, stations: nothing, hasRailways });

function paintOf(layers: LayerSpecification[], id: string): Record<string, unknown> {
  const layer = layers.find((other) => other.id === id);
  if (!layer?.paint) throw new Error(`No layer "${id}"`);
  return layer.paint;
}

it('draws the journey over railways, under names of places', () => {
  const ids = styleFor('atlas').layers.map(({ id }) => id);
  const order = ['water', 'road-motorway', 'rail', 'other-solid', 'selected-solid', 'label_city', 'calls'];
  expect(ids.filter((id) => order.includes(id))).toEqual(order);
  expect(ids.at(-1)).toBe('selected-names');
});

it('keeps names without the images of the style', () => {
  const { layers, glyphs, sprite } = styleFor('night');
  expect(layers.find(({ id }) => id === 'label_city')?.layout).toEqual({ 'text-field': ['get', 'name'] });
  expect(layers.some(({ id }) => id.includes('shield'))).toBe(false);
  expect(glyphs).toBe(base.glyphs);
  expect(sprite).toBeUndefined();
});

it('shows railways only for a train', () => {
  const visibility = (hasRailways: boolean) =>
    styleFor('atlas', hasRailways).layers.find(({ id }) => id === 'rail')?.layout?.visibility;
  expect(visibility(true)).toBe('visible');
  expect(visibility(false)).toBe('none');
});

it.each(Object.keys(LOOKS) as LookId[])('%s: tells legs apart without their colour', (look) => {
  const { layers } = styleFor(look);
  const width = (id: string) => paintOf(layers, id)['line-width'] as number;
  expect(width('selected-solid')).toBeGreaterThan(1.5 * width('other-solid'));
  for (const leg of ['selected', 'other']) {
    expect(width(`${leg}-edge`)).toBeGreaterThan(width(`${leg}-solid`));
    expect(width(`${leg}-solid-core`)).toBeLessThan(width(`${leg}-solid`));
  }
});

it('gives the hollow inside of a dash the same rhythm as the dash', () => {
  const { layers } = styleFor('atlas');
  const pixels = (id: string) => {
    const paint = paintOf(layers, id);
    return (paint['line-dasharray'] as number[]).map((length) => length * (paint['line-width'] as number));
  };
  for (const leg of ['selected', 'other']) {
    const [dash, core] = [pixels(`${leg}-dashed`), pixels(`${leg}-dashed-core`)];
    dash.forEach((length, index) => {
      expect(core[index]).toBeCloseTo(length);
    });
  }
});
