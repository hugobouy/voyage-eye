import { Column, Grid, Link } from '@carbon/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AddJourney } from './AddJourney.tsx';
import { COVERAGE_HEADING_ID, CoverageView } from './CoverageView.tsx';
import { focusJourney, focusJourneys, JourneyList } from './JourneyList.tsx';
import { PAGE_HEADING_ID } from './JourneyPage.tsx';
import { RouteView } from './RouteView.tsx';
import { TopBar } from './TopBar.tsx';
import { useJourneys } from './use-journeys.ts';
import { closeJourney, openJourney, openVideo, useIsCoverageOpen, useOpenJourney } from './use-open-journey.ts';
import { VideoView } from './VideoView.tsx';

export function App() {
  const { state, deletedIds, reload, forget } = useJourneys();
  const isCoverageOpen = useIsCoverageOpen();
  const address = useOpenJourney();
  // "What is covered" only hides the page it was opened from, to keep what was typed there.
  const [behind, setBehind] = useState(address);
  if (!isCoverageOpen && (behind?.id !== address?.id || behind?.view !== address?.view)) setBehind(address);
  const open = isCoverageOpen ? behind : address;
  const openId = open?.id ?? null;
  // The journey whose video was opened last, until the user goes back to the list.
  const [videoId, setVideoId] = useState<string | null>(null);
  if (!open && videoId) setVideoId(null);
  if (open?.view === 'video' && videoId !== open.id) setVideoId(open.id);
  const lastOpenId = useRef(openId);

  useEffect(() => {
    if (!openId && lastOpenId.current) focusJourney(lastOpenId.current);
    lastOpenId.current = openId;
  }, [openId]);

  // Before the browser takes the focus away from what is now hidden.
  const openedFrom = useRef<Element | null>(null);
  useLayoutEffect(() => {
    if (isCoverageOpen) {
      openedFrom.current = document.activeElement;
      document.getElementById(COVERAGE_HEADING_ID)?.focus();
    } else if (openedFrom.current) {
      if (openedFrom.current instanceof HTMLElement) openedFrom.current.focus();
      // Nothing opened it when the page was loaded there, and Safari does not focus a link that is clicked.
      if (document.activeElement === document.body) {
        if (openId) document.getElementById(PAGE_HEADING_ID)?.focus();
        else focusJourneys();
      }
      openedFrom.current = null;
    }
  }, [isCoverageOpen, openId]);

  function leaveCoverage() {
    if (!open) closeJourney();
    else if (open.view === 'video') openVideo(open.id);
    else openJourney(open.id);
  }

  return (
    <>
      <TopBar />
      <main className="page">
        {isCoverageOpen && (
          <CoverageView backLabel={open ? 'Back to the journey' : 'Back to journeys'} onBack={leaveCoverage} />
        )}
        <div hidden={isCoverageOpen}>
          {open?.view === 'route' && (
            <RouteView key={open.id} id={open.id} isBackFromVideo={videoId === open.id} onChanged={reload} />
          )}
          {open?.view === 'video' && <VideoView key={open.id} id={open.id} onRoutesFound={reload} />}
        </div>
        {/* Hidden rather than removed, to keep what was typed in the forms. */}
        <div hidden={isCoverageOpen || openId !== null}>
          <Grid>
            <Column sm={4} md={8} lg={7} className="page-section">
              <AddJourney deletedIds={deletedIds} onSaved={reload} />
            </Column>
            <Column sm={4} md={8} lg={{ span: 8, offset: 8 }} className="page-section">
              <JourneyList state={state} onRetry={reload} onDeleted={forget} />
            </Column>
          </Grid>
        </div>
        <Grid>
          <Column sm={4} md={8} lg={16} className="page-section">
            <p className="helper-text">
              Stations:{' '}
              <Link href="https://github.com/trainline-eu/stations" inline size="sm">
                Trainline, ODbL
              </Link>
              . Railways:{' '}
              <Link href="https://www.openstreetmap.org/copyright" inline size="sm">
                OpenStreetMap contributors, ODbL
              </Link>
              . Map:{' '}
              <Link href="https://openfreemap.org/" inline size="sm">
                OpenFreeMap
              </Link>
            </p>
          </Column>
        </Grid>
      </main>
    </>
  );
}
