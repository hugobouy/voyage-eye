import { useCallback, useEffect, useRef } from 'react';

/** Moves the focus to an element by its id, once the change made in the same event is on the page. */
export function useFocusAfterRender(): (id: string) => void {
  const nextId = useRef<string | null>(null);

  // Runs after every render on purpose: the element may only exist, or be enabled, from this render on.
  useEffect(() => {
    if (!nextId.current) return;
    document.getElementById(nextId.current)?.focus();
    nextId.current = null;
  });

  return useCallback((id) => {
    nextId.current = id;
  }, []);
}
