import type { StationRef } from '../core/journey.ts';
import type { LegRoute } from './leg-routes.ts';

export interface MapStation {
  station: StationRef;
  isOnSelected: boolean;
  /** Where names are too close to each other, the lowest number stays. */
  priority: number;
}

/**
 * The stations of all legs. Those of the selected leg come first, and the ends of a leg before its other stops. A station
 * that several legs share is there once, or its name could be written twice.
 */
export function mapStations(legRoutes: LegRoute[], selectedId: string): MapStation[] {
  const stations = legRoutes.flatMap(({ leg }) =>
    leg.calls.map(({ station }, index): MapStation => {
      const isOnSelected = leg.id === selectedId;
      const isEnd = index === 0 || index === leg.calls.length - 1;
      return { station, isOnSelected, priority: (isOnSelected ? 0 : 2) + (isEnd ? 0 : 1) };
    }),
  );
  const seen = new Set<string>();
  return stations
    .sort((a, b) => a.priority - b.priority)
    .filter(({ station }) => !seen.has(station.id) && seen.add(station.id));
}
