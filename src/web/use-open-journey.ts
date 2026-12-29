import { useSyncExternalStore } from 'react';

export interface OpenJourney {
  id: string;
  view: 'route' | 'video';
}

/**
 * The journey that is open, from the address (#journey/<id> for its route, #journey/<id>/video for its video), so that
 * Back and reload work.
 */
export function useOpenJourney(): OpenJourney | null {
  return parseAddress(useAddress());
}

export const COVERAGE_ADDRESS = '#coverage';

/** Whether the page "What is covered" is open. */
export function useIsCoverageOpen(): boolean {
  return useAddress() === COVERAGE_ADDRESS;
}

/** For a link to its route. */
export const journeyAddress = (id: string): string => `#journey/${id}`;

export function openJourney(id: string) {
  window.location.hash = journeyAddress(id);
}

export function openVideo(id: string) {
  window.location.hash = `journey/${id}/video`;
}

export function showJourney({ id, view }: OpenJourney) {
  if (view === 'video') openVideo(id);
  else openJourney(id);
}

export function closeJourney() {
  window.location.hash = '';
}

export function parseAddress(hash: string): OpenJourney | null {
  const [, id, video] = hash.match(/^#journey\/([^/]+)(\/video)?$/) ?? [];
  return id ? { id, view: video ? 'video' : 'route' } : null;
}

/** What follows the # in the address of the page, with it. */
export function useAddress(): string {
  return useSyncExternalStore(subscribe, () => window.location.hash);
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}
