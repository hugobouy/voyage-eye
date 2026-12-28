import { type RefObject, useLayoutEffect, useRef } from 'react';

/** The tabs of a journey share one column that scrolls. Each comes back where it was left. */
export function useTabScroll(inside: RefObject<HTMLElement | null>, view: string) {
  const positions = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const column = inside.current?.closest('.journey-page__side');
    if (!column) return;
    column.scrollTop = positions.current.get(view) ?? 0;
    const remember = () => positions.current.set(view, column.scrollTop);
    column.addEventListener('scroll', remember, { passive: true });
    return () => column.removeEventListener('scroll', remember);
  }, [inside, view]);
}
