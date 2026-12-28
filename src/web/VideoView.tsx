import { Button, Column, InlineLoading, InlineNotification, Stack } from '@carbon/react';
import { useMemo } from 'react';
import type { SavedJourney } from '../core/api.ts';
import type { VideoLeg } from '../scene/project.ts';
import { JourneyPage } from './JourneyPage.tsx';
import { canRetry, type LegRoute } from './leg-routes.ts';
import { legLabel } from './leg-text.ts';
import { RouteStatus } from './RouteStatus.tsx';
import { failureMessage, failureTitle } from './route-text.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import { useLegRoutes } from './use-leg-routes.ts';
import { openJourney } from './use-open-journey.ts';
import { useFormat } from './use-settings.ts';
import { useVideoOptions } from './use-video-options.ts';
import { VideoEditor } from './VideoEditor.tsx';

const STATUS_ID = 'routes-status';

interface Props {
  id: string;
  /** The routes were found, so the list of journeys is out of date. Also called after leaving the page. */
  onRoutesFound: () => void;
}

export function VideoView({ id, onRoutesFound }: Props) {
  return (
    <JourneyPage id={id} title="Video" backLabel="Back to route" onBack={() => openJourney(id)}>
      {(journey) => <VideoContent journey={journey} onRoutesFound={onRoutesFound} />}
    </JourneyPage>
  );
}

function VideoContent({ journey, onRoutesFound }: { journey: SavedJourney } & Pick<Props, 'onRoutesFound'>) {
  const { legRoutes, retry } = useLegRoutes(journey, onRoutesFound);
  const videoOptions = useVideoOptions(journey);
  // The same list as long as nothing in it changes: a new one would load the preview again.
  const videoLegs = useMemo(() => toVideoLegs(legRoutes), [legRoutes]);
  const [first, ...others] = legRoutes;
  return (
    <>
      <Column sm={4} md={8} lg={16} className="page-section">
        {first && others.length === 0 ? (
          <RouteStatus status={first.status} leg={first.leg} path={first.route.path} onRetry={retry} />
        ) : (
          <RoutesStatus legRoutes={legRoutes} onRetry={retry} />
        )}
      </Column>
      {videoLegs && <VideoEditor legs={videoLegs} videoOptions={videoOptions} />}
    </>
  );
}

/** Null until every leg has its route: a video without one of them would not be the journey. */
function toVideoLegs(legRoutes: LegRoute[]): VideoLeg[] | null {
  const legs = legRoutes.flatMap(({ leg, route: { path } }) => (path ? [{ leg, path }] : []));
  return legs.length === legRoutes.length ? legs : null;
}

/** For several legs: only what is still missing, because the credits below describe each route. */
function RoutesStatus({ legRoutes, onRetry }: { legRoutes: LegRoute[]; onRetry: () => void }) {
  const focusAfterRender = useFocusAfterRender();
  const format = useFormat();
  const isFinding = legRoutes.some(({ status }) => status.kind === 'finding');
  return (
    <div id={STATUS_ID} tabIndex={-1} className="route-status">
      <Stack gap={5}>
        {isFinding && <InlineLoading description="Finding the routes…" aria-live="off" />}
        {legRoutes.map(
          ({ leg, status }, index) =>
            status.kind === 'failed' && (
              <InlineNotification
                key={leg.id}
                className="notification"
                kind="error"
                role="alert"
                title={`${failureTitle(status.failure)} for ${legLabel(leg, index)}`}
                subtitle={failureMessage(status.failure, leg.calls, format)}
                lowContrast
                hideCloseButton
              />
            ),
        )}
        {legRoutes.some(({ status }) => canRetry(status)) && (
          <Button
            kind="tertiary"
            size="md"
            onClick={() => {
              onRetry();
              focusAfterRender(STATUS_ID);
            }}
          >
            Try again
          </Button>
        )}
      </Stack>
      <p role="status" className="cds--visually-hidden">
        {isFinding && 'Finding the routes…'}
      </p>
    </div>
  );
}
