import { expect, it } from 'vitest';
import type { SavedLeg } from '../core/api.ts';
import { routeToFind } from './leg-routes.ts';
import { mapStations } from './map-stations.ts';

const legThrough = (...stations: string[]) =>
  routeToFind({
    id: stations.join('-'),
    mode: 'rail',
    serviceName: 'Train',
    serviceDate: '2026-12-17',
    calls: stations.map((name) => ({ station: { id: name, name, position: [2, 48], timeZone: 'Europe/Paris' } })),
    provenance: { kind: 'manual', sourceId: 'manual' },
    via: [],
  } satisfies SavedLeg);

it('has the stations of all legs once, those of the selected leg first and the ends before the stops', () => {
  const legRoutes = [legThrough('Lille', 'Arras', 'Paris'), legThrough('Paris', 'Dijon', 'Lyon')];
  const names = (selectedId: string) =>
    mapStations(legRoutes, selectedId).map(({ station, isOnSelected }) => `${station.name}${isOnSelected ? '*' : ''}`);
  expect(names('Paris-Dijon-Lyon')).toEqual(['Paris*', 'Lyon*', 'Dijon*', 'Lille', 'Arras']);
  expect(names('Lille-Arras-Paris')).toEqual(['Lille*', 'Paris*', 'Arras*', 'Lyon', 'Dijon']);
});
