import { useSyncExternalStore } from 'react';
import { JOURNEY_SORTS, type JourneySort } from '../core/api.ts';

const KEY = 'voyage-eye.journey-sort';

const listeners = new Set<() => void>();
let current: JourneySort | undefined;

/** How the list of journeys is sorted. The browser remembers it. */
export function useJourneySort(): [JourneySort, (sort: JourneySort) => void] {
  return [useSyncExternalStore(subscribe, getSort), setSort];
}

function getSort(): JourneySort {
  current ??= JOURNEY_SORTS.find((sort) => sort === readSaved()) ?? 'date';
  return current;
}

function setSort(sort: JourneySort) {
  current = sort;
  try {
    localStorage.setItem(KEY, sort);
  } catch {
    // The browser may refuse to keep anything. The choice then lasts until the page is closed.
  }
  for (const listener of listeners) listener();
}

function readSaved(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
