import { useEffect, useRef, useState } from 'react';
import type { Station, TrainQuery, TrainSearchResult } from '../core/api.ts';
import { type FailureCode, failureCode, searchTrains } from './api.ts';

/** What was asked, kept with the answer because the form may have changed since. */
export interface Search {
  query: TrainQuery;
  from: Station;
  to: Station;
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

  /** A new search replaces the one before, even if that one has no answer yet. */
  async function start(search: Search) {
    running.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    running.current = controller;
    setState({ status: 'searching' });
    let next: TrainSearchState;
    try {
      next = { status: 'done', search, result: await searchTrains(search.query, signal) };
    } catch (error) {
      next = { status: 'failed', code: failureCode(error) };
    }
    if (!signal.aborted) setState(next);
  }

  return { state, start };
}
