import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PAGE_HEADING_ID } from './JourneyPage.tsx';
import { showJourney, useIsCoverageOpen, useOpenJourney } from './use-open-journey.ts';

/**
 * The journey to show. It is the one of the address, except while a video is being exported: the page then stays, and
 * asks before it goes to another journey or to the list. The browser itself asks before it closes or reloads the page.
 * "What is covered" only hides the journey, or the list, it was opened from.
 */
export function useLeaveGuard(isExporting: boolean) {
  const address = useOpenJourney();
  const isCoverageOpen = useIsCoverageOpen();
  const [open, setOpen] = useState(address);
  const [isAsking, setIsAsking] = useState(false);
  const isElsewhere = !isCoverageOpen && open !== null && address?.id !== open.id;
  if (isElsewhere && isExporting) {
    if (!isAsking) setIsAsking(true);
  } else if (isAsking) {
    // Back on the journey, by "Stay" or by the buttons of the browser.
    if (!isElsewhere) setIsAsking(false);
  } else if (!isCoverageOpen && (address?.id !== open?.id || address?.view !== open?.view)) setOpen(address);

  /** The browser is already at the other address. */
  function stay() {
    if (open) showJourney(open);
  }

  // The export ended before the answer: the page must say how, so it stays.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the export ends
  useEffect(() => {
    if (isAsking && !isExporting) stay();
  }, [isAsking, isExporting]);

  const focused = useRef<Element | null>(null);
  useLayoutEffect(() => {
    if (isAsking) focused.current = document.activeElement;
    else if (focused.current) {
      if (focused.current instanceof HTMLElement) focused.current.focus();
      // The button to cancel is gone when the export has ended.
      if (document.activeElement === document.body) document.getElementById(PAGE_HEADING_ID)?.focus();
      focused.current = null;
    }
  }, [isAsking]);

  useEffect(() => {
    if (!isExporting) return;
    const ask = (event: Event) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [isExporting]);

  return {
    open,
    isAsking,
    stay,
    leave() {
      setOpen(address);
      setIsAsking(false);
    },
  };
}
