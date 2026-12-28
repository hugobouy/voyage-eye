import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { SavedJourney } from '../core/api.ts';
import { courseOf, isSameCourse } from '../core/legs.ts';
import type { ViaPoint } from '../core/path.ts';
import { findPath, saveViaPoints } from './api.ts';
import { createLegRoutes, type LegRoute, routeToFind } from './leg-routes.ts';

/** The route of each leg, in travel order. The list stays the same as long as nothing in it changes. */
export function useLegRoutes(
  { id, legs }: SavedJourney,
  onSettled: () => void,
  onViaSaved: (legId: string, via: ViaPoint[]) => void = () => {},
  onOutdated: () => void = () => {},
) {
  // The page of another journey is another component, so the id never changes.
  const [store] = useState(() =>
    createLegRoutes({
      findPath: (legId, signal) => findPath(id, legId, signal),
      saveVia: (leg, via) => saveViaPoints(id, leg, via),
      onViaSaved,
      onOutdated,
      onSettled,
    }),
  );
  const known = useSyncExternalStore(store.subscribe, store.current);
  useEffect(() => store.close, [store]);
  useEffect(() => {
    // In development, React runs each effect twice at first. Without this wait the server would find each route twice,
    // which takes seconds for several long legs.
    const timer = setTimeout(() => store.setLegs(legs));
    return () => clearTimeout(timer);
  }, [store, legs]);

  // A leg that has just changed is on the page once before its route is asked for: the old line is not its own.
  const legRoutes = useMemo<LegRoute[]>(
    () =>
      legs.map((leg) => {
        const legRoute = known.get(leg.id);
        return legRoute && isSameCourse(courseOf(legRoute.leg), courseOf(leg)) ? legRoute : routeToFind(leg);
      }),
    [legs, known],
  );
  return { legRoutes, change: store.change, retry: store.retry };
}
