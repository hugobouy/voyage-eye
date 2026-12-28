import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SavedJourney } from '../core/api.ts';
import type { ViaPoint } from '../core/path.ts';
import { type FailureCode, failureCode, getJourney } from './api.ts';
import { videoOptionsSaved } from './use-video-options.ts';

export type JourneyState =
  { status: 'loading' } | { status: 'ready'; journey: SavedJourney } | { status: 'failed'; code: FailureCode };

export interface JourneyUpdate {
  /** Shows the journey as the server has just saved it. */
  replace: (journey: SavedJourney) => void;
  /** After the via points of a leg were saved. */
  setVia: (legId: string, via: ViaPoint[]) => void;
  /** Reads the journey again, for example when it changed in another tab. Shows what it has until then. */
  refresh: () => void;
}

export function useJourney(id: string) {
  const [state, setState] = useState<JourneyState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt means "ask again"
  useEffect(() => {
    let isCurrent = true;
    videoOptionsSaved(id)
      .then(() => getJourney(id))
      .then((journey) => isCurrent && setState((current) => withJourney(current, journey)))
      .catch((error) => isCurrent && setState((current) => withFailure(current, failureCode(error))));
    return () => {
      isCurrent = false;
    };
  }, [id, attempt]);

  const refresh = useCallback(() => setAttempt((count) => count + 1), []);
  const retry = useCallback(() => {
    setState({ status: 'loading' });
    refresh();
  }, [refresh]);

  const update = useMemo<JourneyUpdate>(
    () => ({
      replace: (journey) => setState((current) => withJourney(current, journey)),
      setVia: (legId, via) =>
        setState((current) => {
          if (current.status !== 'ready') return current;
          const legs = current.journey.legs.map((leg) => {
            if (leg.id !== legId) return leg;
            // The sketch was made for the points before.
            const { sketch: _, ...others } = leg;
            return { ...others, via };
          });
          return { status: 'ready', journey: { ...current.journey, legs } };
        }),
      refresh,
    }),
    [refresh],
  );

  return { state, retry, update };
}

/** Legs that are the same stay the same objects: a new one would load the map again. */
function withJourney(current: JourneyState, journey: SavedJourney): JourneyState {
  const shown = current.status === 'ready' ? current.journey.legs : [];
  const legs = journey.legs.map((leg) => {
    const before = shown.find(({ id }) => id === leg.id);
    return before && JSON.stringify(before.calls) === JSON.stringify(leg.calls) ? { ...leg, calls: before.calls } : leg;
  });
  return { status: 'ready', journey: { ...journey, legs } };
}

/** A journey already shown stays, unless it no longer exists. */
function withFailure(current: JourneyState, code: FailureCode): JourneyState {
  return current.status === 'ready' && code !== 'not-found' ? current : { status: 'failed', code };
}
