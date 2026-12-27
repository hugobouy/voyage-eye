import { Column } from '@carbon/react';
import type { SavedJourney } from '../core/api.ts';
import { JourneyPage } from './JourneyPage.tsx';
import { RouteStatus } from './RouteStatus.tsx';
import { openJourney } from './use-open-journey.ts';
import { useRoute } from './use-route.ts';
import { VideoEditor } from './VideoEditor.tsx';

export function VideoView({ id }: { id: string }) {
  return (
    <JourneyPage id={id} title="Video" backLabel="Back to route" onBack={() => openJourney(id)}>
      {(journey) => <VideoContent journey={journey} />}
    </JourneyPage>
  );
}

function VideoContent({ journey }: { journey: SavedJourney }) {
  const { route, status, retry } = useRoute(journey);
  return (
    <>
      <Column sm={4} md={8} lg={16} className="page-section">
        <RouteStatus status={status} calls={journey.calls} distance={route.path?.distance} onRetry={retry} />
      </Column>
      {route.path && <VideoEditor journey={journey} path={route.path} />}
    </>
  );
}
