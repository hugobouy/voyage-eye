import { Button, InlineLoading, InlineNotification, Stack } from '@carbon/react';
import { useId, useMemo } from 'react';
import type { VideoLeg } from '../scene/project.ts';
import { canRetry, type LegRoute } from './leg-routes.ts';
import { legLabel } from './leg-text.ts';
import { useFindingText } from './RouteStatus.tsx';
import { failureMessage, failureTitle } from './route-text.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import { useHeld } from './use-held.ts';
import { useFormat } from './use-settings.ts';
import type { VideoExport } from './use-video-export.ts';
import type { VideoOptionsState } from './use-video-options.ts';
import { VideoEditor } from './VideoEditor.tsx';

interface Props {
  legRoutes: LegRoute[];
  videoOptions: VideoOptionsState;
  videoExport: VideoExport;
  isShown: boolean;
  onRetry: () => void;
}

export function VideoTab({ legRoutes, videoOptions, videoExport, isShown, onRetry }: Props) {
  // The same list as long as nothing in it changes: a new one would load the preview again.
  const found = useMemo(() => toVideoLegs(legRoutes), [legRoutes]);
  // The export has its own legs. The page keeps them too, so that the credits are those of the file, also when a change
  // made just before the export is only saved meanwhile.
  const legs = useHeld(found, videoExport.state.status === 'working');
  return (
    <>
      <RoutesStatus legRoutes={legRoutes} onRetry={onRetry} />
      {legs ? (
        <VideoEditor legs={legs} videoOptions={videoOptions} videoExport={videoExport} isShown={isShown} />
      ) : (
        <div className="journey-page__main journey-page__main--video">
          <div className="video-stage">
            <div className="video-stage__screen">
              <div className="video-preview" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Null until every leg has its route: a video without one of them would not be the journey. After a change of via
 * points, a leg still has its old line, which is not enough.
 */
function toVideoLegs(legRoutes: LegRoute[]): VideoLeg[] | null {
  const legs = legRoutes.flatMap(({ leg, route: { path }, status }) =>
    path && status.kind === 'found' ? [{ leg, path }] : [],
  );
  return legs.length === legRoutes.length ? legs : null;
}

/** Only what is still missing. The tab of the route describes those that were found. */
function RoutesStatus({ legRoutes, onRetry }: { legRoutes: LegRoute[]; onRetry: () => void }) {
  const id = useId();
  const focusAfterRender = useFocusAfterRender();
  const format = useFormat();
  const findingText = useFindingText(legRoutes);
  const isFinding = legRoutes.some(({ status }) => status.kind === 'finding');
  return (
    <div id={id} tabIndex={-1} className="route-status journey-page__status">
      <Stack gap={5}>
        {isFinding && <InlineLoading description={findingText} aria-live="off" />}
        {legRoutes.map(
          ({ leg, status }, index) =>
            status.kind === 'failed' && (
              <InlineNotification
                key={leg.id}
                className="notification"
                kind="error"
                role="alert"
                title={
                  legRoutes.length > 1
                    ? `${failureTitle(status.failure)} for ${legLabel(leg, index)}`
                    : failureTitle(status.failure)
                }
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
              focusAfterRender(id);
            }}
          >
            Try again
          </Button>
        )}
      </Stack>
      <p role="status" className="cds--visually-hidden">
        {isFinding && findingText}
      </p>
    </div>
  );
}
