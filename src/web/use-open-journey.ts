import { useSyncExternalStore } from 'react';

/** The journey whose route is open, from the address (#journey/<id>), so that Back and reload work. */
export function useOpenJourney(): string | null {
  return useSyncExternalStore(subscribe, readId);
}

export function openJourney(id: string) {
  window.location.hash = `journey/${id}`;
}

export function closeJourney() {
  window.location.hash = '';
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function readId(): string | null {
  return window.location.hash.match(/^#journey\/(.+)$/)?.[1] ?? null;
}
