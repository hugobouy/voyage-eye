import { ArrowLeft } from '@carbon/icons-react';
import { Button, Column, Grid, InlineNotification, SkeletonText, Stack } from '@carbon/react';
import { useEffect } from 'react';
import { describeProvenance, describeRoute, formatDate } from './journey-text.ts';
import { RouteEditor } from './RouteEditor.tsx';
import { failureMessage } from './route-text.ts';
import { useJourney } from './use-journey.ts';
import { closeJourney } from './use-open-journey.ts';

const HEADING_ID = 'route-heading';

export function RouteView({ id }: { id: string }) {
  const { state, retry } = useJourney(id);
  const journey = state.status === 'ready' ? state.journey : null;

  // The button that opened this view is now hidden and has lost the focus.
  useEffect(() => document.getElementById(HEADING_ID)?.focus(), []);

  return (
    <section aria-labelledby={HEADING_ID} aria-busy={state.status === 'loading'}>
      <Grid>
        <Column sm={4} md={8} lg={16} className="page-section">
          <Stack gap={5}>
            <Button kind="ghost" size="md" renderIcon={ArrowLeft} onClick={closeJourney}>
              Back to journeys
            </Button>
            <div>
              <h2 id={HEADING_ID} className="section-heading" tabIndex={-1}>
                {journey ? `Route of ${journey.serviceName}` : 'Route'}
              </h2>
              {journey && (
                <>
                  <p className="journey-line">
                    {formatDate(journey.serviceDate)}, {describeRoute(journey)}
                  </p>
                  <p className="helper-text">{describeProvenance(journey.provenance)}</p>
                </>
              )}
            </div>
            {state.status === 'loading' && <SkeletonText paragraph lineCount={3} />}
            {state.status === 'failed' && (
              <>
                <InlineNotification
                  className="notification"
                  kind="error"
                  role="alert"
                  title={state.code === 'not-found' ? 'No such journey' : 'Journey not loaded'}
                  subtitle={
                    state.code === 'not-found'
                      ? 'It may have been deleted, or the address is incomplete.'
                      : failureMessage({ step: 'find', code: state.code }, [])
                  }
                  lowContrast
                  hideCloseButton
                />
                {state.code !== 'not-found' && (
                  <Button
                    kind="tertiary"
                    size="md"
                    onClick={() => {
                      retry();
                      document.getElementById(HEADING_ID)?.focus();
                    }}
                  >
                    Try again
                  </Button>
                )}
              </>
            )}
          </Stack>
        </Column>
        {journey && <RouteEditor journey={journey} />}
      </Grid>
    </section>
  );
}
