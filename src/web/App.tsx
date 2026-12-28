import { Column, Grid, Link } from '@carbon/react';
import { useEffect, useRef, useState } from 'react';
import { AddJourney } from './AddJourney.tsx';
import { focusJourney, JourneyList } from './JourneyList.tsx';
import { RouteView } from './RouteView.tsx';
import { TopBar } from './TopBar.tsx';
import { useJourneys } from './use-journeys.ts';
import { useOpenJourney } from './use-open-journey.ts';
import { VideoView } from './VideoView.tsx';

export function App() {
  const { state, deletedIds, reload, forget } = useJourneys();
  const open = useOpenJourney();
  const openId = open?.id ?? null;
  // The journey whose video was opened last, until the user goes back to the list.
  const [videoId, setVideoId] = useState<string | null>(null);
  if (!open && videoId) setVideoId(null);
  if (open?.view === 'video' && videoId !== open.id) setVideoId(open.id);
  const [isAdding, setIsAdding] = useState(false);
  // Saving a new journey opens it, and so can "Back".
  if (open && isAdding) setIsAdding(false);
  const lastOpenId = useRef(openId);

  useEffect(() => {
    if (!openId && lastOpenId.current) focusJourney(lastOpenId.current);
    lastOpenId.current = openId;
  }, [openId]);

  return (
    <>
      <TopBar />
      <main className="page">
        {open?.view === 'route' && (
          <RouteView key={open.id} id={open.id} isBackFromVideo={videoId === open.id} onChanged={reload} />
        )}
        {open?.view === 'video' && <VideoView key={open.id} id={open.id} onRoutesFound={reload} />}
        {/* Hidden rather than removed, to be there at once when the user comes back, scrolled to the same place. */}
        <div hidden={openId !== null}>
          <Grid>
            <Column sm={4} md={8} lg={16} className="page-section">
              <JourneyList state={state} onAdd={() => setIsAdding(true)} onRetry={reload} onDeleted={forget} />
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
      {/* On every page, to keep what was typed. */}
      <AddJourney isOpen={isAdding} onClose={() => setIsAdding(false)} deletedIds={deletedIds} onSaved={reload} />
    </>
  );
}
