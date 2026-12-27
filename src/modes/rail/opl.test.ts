import { expect, test } from 'vitest';
import { parseOplWay } from './opl.ts';

test('reads tags and located nodes of a way', () => {
  const line = 'w740 v27 dV c0 t2026-12-04T17:27:11Z i0 u Tmaxspeed=45%20%mph,railway=rail Nn1x-1.81y52.57,n2x3y-0.5';
  expect(parseOplWay(line)).toEqual({
    tags: { maxspeed: '45 mph', railway: 'rail' },
    nodes: [
      { id: 1, position: [-1.81, 52.57] },
      { id: 2, position: [3, -0.5] },
    ],
  });
});

test('decodes separators and accents inside tag values', () => {
  const way = parseOplWay('w1 Tname=A%2c%%20%B%3d%C%20%%e9% Nn1x0y0');
  expect(way?.tags).toEqual({ name: 'A, B=C é' });
});

test('leaves out nodes without coordinates', () => {
  expect(parseOplWay('w1 Trailway=rail Nn1x0y0,n2xy,n3,n4x1y1')?.nodes.map(({ id }) => id)).toEqual([1, 4]);
});

test('ignores lines that are not ways', () => {
  expect(parseOplWay('n1 v1 dV Trailway=station x1 y2')).toBeUndefined();
  expect(parseOplWay('')).toBeUndefined();
});
