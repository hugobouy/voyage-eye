import { useSyncExternalStore } from 'react';
import { parseSettings, type Settings } from './settings.ts';

// The settings, kept in this browser. index.html also reads them, for the first picture of the page.

const KEY = 'voyage-eye-settings';

/** `isKept` is false when the browser refuses to save them: they are then lost with the page. */
let state: { settings: Settings; isKept: boolean } = { settings: parseSettings(read()), isKept: true };
const listeners = new Set<() => void>();

export function useSettings() {
  return useSyncExternalStore(subscribe, () => state);
}

/** The way to write dates and distances. The same object until it changes, so that it can be compared. */
export const useFormat = () => useSettings().settings.format;

export function changeSettings(change: Partial<Settings>) {
  const settings = { ...state.settings, ...change };
  show({ settings, isKept: save(settings) });
}

// Changed in another tab.
window.addEventListener('storage', ({ key }) => {
  // Without a key, everything was removed.
  if (key === KEY || key === null) show({ settings: parseSettings(read()), isKept: true });
});

function show(next: typeof state) {
  state = next;
  // The colours for each are in theme.scss. Without the attribute, they follow the system.
  const { dataset } = document.documentElement;
  if (state.settings.theme === 'system') delete dataset.theme;
  else dataset.theme = state.settings.theme;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// A browser that blocks storage throws as soon as it is touched.
function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function save(settings: Settings): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
