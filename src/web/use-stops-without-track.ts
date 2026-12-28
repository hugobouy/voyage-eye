import { useEffect, useState } from 'react';
import type { TrainQuery } from '../core/api.ts';
import { findStopsWithoutTrack } from './api.ts';

const NONE: ReadonlySet<string> = new Set();

/**
 * The stops of the found trains where no route can be shown. Asked for after the search, because the first answer
 * waits several seconds for the rail network. Without an answer nothing is said: the page of the journey explains what is wrong.
 */
export function useStopsWithoutTrack({ date, from, to }: TrainQuery, hasTrains: boolean) {
  const [state, setState] = useState({ isChecking: hasTrains, withoutTrack: NONE });

  useEffect(() => {
    if (!hasTrains) return;
    const controller = new AbortController();
    const { signal } = controller;
    findStopsWithoutTrack({ date, from, to }, signal)
      .catch(() => [])
      .then((ids) => {
        if (!signal.aborted) setState({ isChecking: false, withoutTrack: new Set(ids) });
      });
    return () => controller.abort();
  }, [date, from, to, hasTrains]);

  return state;
}
