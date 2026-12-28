import { Column, Grid, Link } from '@carbon/react';
import { useEffect, useRef, useState } from 'react';
import { AddJourney } from './AddJourney.tsx';
import { focusJourney, JourneyList } from './JourneyList.tsx';
import { RouteView } from './RouteView.tsx';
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
  const lastOpenId = useRef(openId);

  useEffect(() => {
    if (!openId && lastOpenId.current) {
      focusJourney(lastOpenId.current);
      // Its route may have been found meanwhile, which gives its distance.
      reload();
    }
    lastOpenId.current = openId;
  }, [openId, reload]);

  return (
    <main className="page">
      <Grid>
        <Column sm={4} md={8} lg={16}>
          <h1 className="page-heading">Voyage Eye</h1>
        </Column>
      </Grid>
      {open?.view === 'route' && (
        <RouteView key={open.id} id={open.id} isBackFromVideo={videoId === open.id} onChanged={reload} />
      )}
      {open?.view === 'video' && <VideoView key={open.id} id={open.id} />}
      {/* Hidden rather than removed, to keep what was typed in the forms. */}
      <div hidden={openId !== null}>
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
  );
}
