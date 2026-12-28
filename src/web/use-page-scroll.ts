import { useLayoutEffect, useRef } from 'react';

type PageName = 'journeys' | 'journey' | 'coverage';

/** Each page starts at its top. The list of journeys comes back where it was left: the page of a journey never scrolls. */
export function usePageScroll(page: PageName) {
  const lastPage = useRef(page);
  const listPosition = useRef(0);

  useLayoutEffect(() => {
    // Not when the app is loaded: the browser finds the place itself.
    if (lastPage.current !== page) window.scrollTo(0, page === 'journeys' ? listPosition.current : 0);
    lastPage.current = page;
    if (page !== 'journeys') return;
    const remember = () => {
      listPosition.current = window.scrollY;
    };
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [page]);
}
