import { useEffect, useRef, useState } from 'react';
import type { TrainQuery, TrainSearchResult } from '../core/api.ts';
import { ApiFailure, type FailureCode, failureCode, searchTrains } from './api.ts';
import type { KnownStation } from './journey-form.ts';

/** What was asked, kept with the answer because the form may have changed since. */
export interface Search {
  query: TrainQuery;
  from: KnownStation;
  to: KnownStation;
}

export type TrainSearchState =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'done'; search: Search; result: TrainSearchResult }
  | { status: 'failed'; code: FailureCode };

export function useTrainSearch() {
  const [state, setState] = useState<TrainSearchState>({ status: 'idle' });
  const running = useRef<AbortController>(undefined);
  useEffect(() => () => running.current?.abort(), []);

  /**
   * A new search replaces the one before, even if that one has no answer yet. Gives the field that the server did not
   * accept, if any.
   */
  async function start(search: Search): Promise<string | undefined> {
    running.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    running.current = controller;
    setState({ status: 'searching' });
    let next: TrainSearchState;
    let field: string | undefined;
    try {
      next = { status: 'done', search, result: await searchTrains(search.query, signal) };
    } catch (error) {
      next = { status: 'failed', code: failureCode(error) };
      if (error instanceof ApiFailure) field = error.field;
    }
    if (signal.aborted) return undefined;
    setState(next);
    return field;
  }

  return { state, start };
}
