import { Button, InlineLoading, InlineNotification, Stack } from '@carbon/react';
import { useEffect, useState } from 'react';
import type { Call } from '../core/journey.ts';
import { failureMessage, failureTitle, formatDistance } from './route-text.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import type { RouteStatus as Status } from './use-route.ts';

/** After this time, the server is probably loading the rail network. */
const SLOW_AFTER_MS = 1500;
const STATUS_ID = 'route-status';

interface Props {
  status: Status;
  calls: Call[];
  /** Metres. */
  distance: number | undefined;
  onRetry: () => void;
}

export function RouteStatus({ status, calls, distance, onRetry }: Props) {
  const focusAfterRender = useFocusAfterRender();
  const isSlow = useIsSlow(status.kind === 'finding');
  const findingText = isSlow
    ? 'Finding the route… The first one takes several seconds, while the rail network is loaded.'
    : 'Finding the route…';
  const foundText = status.kind === 'found' && distance !== undefined ? `${formatDistance(distance)} by rail` : '';

  return (
    <div id={STATUS_ID} tabIndex={-1} className="route-status">
      {status.kind === 'finding' && <InlineLoading description={findingText} aria-live="off" />}
      {foundText && (
        <>
          <p className="journey-line">{foundText}</p>
          <p className="helper-text">
            The most likely line, calculated from OpenStreetMap. It is not proof of the exact tracks the train used.
          </p>
        </>
      )}
      {status.kind === 'failed' && (
        <Stack gap={5}>
          <InlineNotification
            className="notification"
            kind="error"
            role="alert"
            title={failureTitle(status.failure)}
            subtitle={failureMessage(status.failure, calls)}
            lowContrast
            hideCloseButton
          />
          {status.failure.code !== 'path-not-found' && (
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
      )}
      <p role="status" className="cds--visually-hidden">
        {status.kind === 'finding' ? findingText : foundText && `Route found, ${foundText}.`}
      </p>
    </div>
  );
}

function useIsSlow(isWaiting: boolean): boolean {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setIsSlow(false);
    };
  }, [isWaiting]);
  return isSlow;
}
