import { Column } from '@carbon/react';
import { useMemo } from 'react';
import type { SavedLeg } from '../core/api.ts';
import { firstLeg } from '../core/journey.ts';
import type { VideoLeg } from '../scene/project.ts';
import { JourneyPage } from './JourneyPage.tsx';
import { NO_VIDEO_YET } from './RouteEditor.tsx';
import { RouteStatus } from './RouteStatus.tsx';
import { openJourney } from './use-open-journey.ts';
import { useRoute } from './use-route.ts';
import { VideoEditor } from './VideoEditor.tsx';

export function VideoView({ id }: { id: string }) {
  return (
    <JourneyPage id={id} title="Video" backLabel="Back to route" onBack={() => openJourney(id)}>
      {(journey) =>
        journey.legs.length === 1 ? (
          <VideoContent journeyId={id} leg={firstLeg(journey)} />
        ) : (
          <Column sm={4} md={8} lg={16} className="page-section">
            <p>{NO_VIDEO_YET}</p>
          </Column>
        )
      }
    </JourneyPage>
  );
}

function VideoContent({ journeyId, leg }: { journeyId: string; leg: SavedLeg }) {
  const { route, status, retry } = useRoute(journeyId, leg);
  const { path } = route;
  // The same list as long as nothing in it changes: a new one would load the preview again.
  const legs = useMemo<VideoLeg[] | null>(() => path && [{ leg, path }], [leg, path]);
  return (
    <>
      <Column sm={4} md={8} lg={16} className="page-section">
        <RouteStatus status={status} leg={leg} path={path} onRetry={retry} />
      </Column>
      {legs && <VideoEditor legs={legs} />}
    </>
  );
}
