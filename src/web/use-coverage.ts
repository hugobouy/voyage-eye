import { useEffect, useState } from 'react';
import type { Coverage } from '../core/api.ts';
import { type FailureCode, failureCode, getCoverage } from './api.ts';

type CoverageState =
  { status: 'loading' } | { status: 'ready'; coverage: Coverage } | { status: 'failed'; code: FailureCode };

export function useCoverage() {
  const [state, setState] = useState<CoverageState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt means "ask again"
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setState({ status: 'loading' });
    getCoverage(signal)
      .then((coverage) => !signal.aborted && setState({ status: 'ready', coverage }))
      .catch((error) => !signal.aborted && setState({ status: 'failed', code: failureCode(error) }));
    return () => controller.abort();
  }, [attempt]);

  return { state, retry: () => setAttempt((current) => current + 1) };
}
