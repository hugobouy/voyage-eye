import { useCallback, useEffect, useState } from 'react';
import type { SavedJourney } from '../core/api.ts';
import { type FailureCode, failureCode, listJourneys } from './api.ts';
import { useJourneySort } from './journey-sort.ts';

export type JourneysState =
  | { status: 'loading' }
  /** With a code when the list could not be read again: it is then the one from before. */
  | { status: 'ready'; journeys: SavedJourney[]; code?: FailureCode }
  | { status: 'failed'; code: FailureCode };

export function useJourneys() {
  const [state, setState] = useState<JourneysState>({ status: 'loading' });
  const [sort] = useJourneySort();
  const [version, setVersion] = useState(0);
  const [deletedIds, setDeletedIds] = useState<ReadonlySet<string>>(new Set());

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new version means "ask again"
  useEffect(() => {
    let isCurrent = true;
    listJourneys(sort)
      .then((journeys) => isCurrent && setState({ status: 'ready', journeys }))
      .catch((error) => {
        const code = failureCode(error);
        if (isCurrent)
          setState((current) => ({ ...(current.status === 'ready' ? current : { status: 'failed' }), code }));
      });
    return () => {
      isCurrent = false;
    };
  }, [version, sort]);

  /** The list already shown stays until the new one arrives. */
  const reload = useCallback(() => {
    setState((current) =>
      current.status === 'ready' ? { status: 'ready', journeys: current.journeys } : { status: 'loading' },
    );
    setVersion((current) => current + 1);
  }, []);

  /** Takes a deleted journey off the list. */
  const forget = useCallback((id: string) => {
    setDeletedIds((current) => new Set([...current, id]));
    setState((current) =>
      current.status === 'ready'
        ? { ...current, journeys: current.journeys.filter((journey) => journey.id !== id) }
        : current,
    );
  }, []);

  return { state, deletedIds, reload, forget };
}
