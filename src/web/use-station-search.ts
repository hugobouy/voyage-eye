import { useEffect, useState } from 'react';
import type { Station } from '../core/api.ts';
import type { Mode } from '../core/journey.ts';
import { failureCode, searchStations } from './api.ts';

const TYPING_PAUSE_MS = 250;
/** After this time, the server is probably downloading the station list. */
const SLOW_AFTER_MS = 1500;
const MIN_LETTERS = 2;

export type SearchStatus =
  'idle' | 'too-short' | 'searching' | 'slow' | 'found' | 'no-match' | 'unavailable' | 'unreachable';

interface Answer {
  /** The search it answers, so that an older answer is never shown for a newer text. */
  search: string;
  status: SearchStatus;
}

/** Searches while the user types. Pass null when there is nothing to search. */
export function useStationSearch(text: string | null, mode: Mode) {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [stations, setStations] = useState<Station[]>([]);

  const query = text?.trim() ?? '';
  const isLongEnough = query.length >= MIN_LETTERS;
  const search = `${attempt} ${mode} ${query}`;

  useEffect(() => {
    if (!isLongEnough) return;
    const controller = new AbortController();
    const { signal } = controller;

    const slowTimer = setTimeout(() => setAnswer({ search, status: 'slow' }), SLOW_AFTER_MS);
    const typingTimer = setTimeout(async () => {
      let found: Station[] = [];
      let status: SearchStatus;
      try {
        found = await searchStations(query, mode, signal);
        status = found.length > 0 ? 'found' : 'no-match';
      } catch (error) {
        status = failureCode(error) === 'stations-unavailable' ? 'unavailable' : 'unreachable';
      }
      if (signal.aborted) return;
      clearTimeout(slowTimer);
      setStations(found);
      setAnswer({ search, status });
    }, TYPING_PAUSE_MS);

    return () => {
      clearTimeout(slowTimer);
      clearTimeout(typingTimer);
      controller.abort();
    };
  }, [query, mode, search, isLongEnough]);

  let status: SearchStatus = 'idle';
  if (query && !isLongEnough) status = 'too-short';
  else if (query) status = answer?.search === search ? answer.status : 'searching';

  return { status, stations, retry: () => setAttempt((count) => count + 1) };
}
