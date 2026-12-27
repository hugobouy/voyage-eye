import { useEffect, useState } from 'react';
import type { SavedJourney } from '../core/api.ts';
import { type FailureCode, failureCode, getJourney } from './api.ts';

export type JourneyState =
  { status: 'loading' } | { status: 'ready'; journey: SavedJourney } | { status: 'failed'; code: FailureCode };

export function useJourney(id: string) {
  const [state, setState] = useState<JourneyState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt means "ask again"
  useEffect(() => {
    let isCurrent = true;
    getJourney(id)
      .then((journey) => isCurrent && setState({ status: 'ready', journey }))
      .catch((error) => isCurrent && setState({ status: 'failed', code: failureCode(error) }));
    return () => {
      isCurrent = false;
    };
  }, [id, attempt]);

  function retry() {
    setState({ status: 'loading' });
    setAttempt((count) => count + 1);
  }

  return { state, retry };
}
