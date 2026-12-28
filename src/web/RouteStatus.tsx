import { Button, InlineLoading, InlineNotification, Stack } from '@carbon/react';
import { useEffect, useId, useState } from 'react';
import type { Path } from '../core/path.ts';
import { canRetry, type LegRoute, type RouteStatus as Status } from './leg-routes.ts';
import { describeDistance, failureMessage, failureTitle } from './route-text.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import { useFormat } from './use-settings.ts';

/** After this time, the server is probably loading the rail network. */
const SLOW_AFTER_MS = 1500;

interface Props {
  status: Status;
  leg: LegRoute['leg'];
  path: Path | null;
  onRetry: () => void;
}

export function RouteStatus({ status, leg, path, onRetry }: Props) {
  const focusAfterRender = useFocusAfterRender();
  const format = useFormat();
  const id = useId();
  const findingText = useFindingText([{ status, leg }]);
  const foundText = status.kind === 'found' && path ? describeDistance(path, format) : '';

  return (
    <div id={id} tabIndex={-1} className="route-status">
      {status.kind === 'finding' && <InlineLoading description={findingText} aria-live="off" />}
      {foundText && (
        <>
          <p className="journey-line">{foundText}</p>
          <p className="helper-text">
            {path?.isIndicative
              ? 'Indicative line, not the real route: it only joins the stops and your via points.'
              : 'The most likely line, calculated from OpenStreetMap. It is not proof of the exact tracks the train used.'}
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
            subtitle={failureMessage(status.failure, leg.calls, format)}
            lowContrast
            hideCloseButton
          />
          {canRetry(status) && (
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
      )}
      <p role="status" className="cds--visually-hidden">
        {status.kind === 'finding' ? findingText : foundText && `Route found, ${foundText}.`}
      </p>
    </div>
  );
}

/** What to say while the routes of these legs are being found. */
export function useFindingText(legRoutes: Pick<LegRoute, 'status' | 'leg'>[]): string {
  const isSlow = useIsSlow(legRoutes.some(({ status, leg }) => status.kind === 'finding' && leg.mode === 'rail'));
  const text = legRoutes.length > 1 ? 'Finding the routes…' : 'Finding the route…';
  return isSlow ? `${text} The first one takes several seconds, while the rail network is loaded.` : text;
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
