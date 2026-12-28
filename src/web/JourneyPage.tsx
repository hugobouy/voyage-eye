import { ArrowLeft } from '@carbon/icons-react';
import { Button, Column, Grid, InlineNotification, SkeletonText, Stack } from '@carbon/react';
import { type ReactNode, useEffect } from 'react';
import type { SavedJourney } from '../core/api.ts';
import { firstLeg } from '../core/journey.ts';
import { describeProvenance, describeRoute, formatDate } from './journey-text.ts';
import { failureMessage } from './route-text.ts';
import { useJourney } from './use-journey.ts';

export const PAGE_HEADING_ID = 'journey-page-heading';

interface Props {
  id: string;
  /** What the page shows of the journey: "Route" becomes "Route of TGV INOUI 6607". */
  title: string;
  backLabel: string;
  onBack: () => void;
  /** The content, once the journey is loaded: columns of a grid. */
  children: (journey: SavedJourney) => ReactNode;
}

/** Loads a journey, and shows what it is above the content of the page. */
export function JourneyPage({ id, title, backLabel, onBack, children }: Props) {
  const { state, retry } = useJourney(id);
  const journey = state.status === 'ready' ? state.journey : null;
  const leg = journey && firstLeg(journey);

  // The button that opened this page is now gone or hidden, and has lost the focus.
  useEffect(() => document.getElementById(PAGE_HEADING_ID)?.focus(), []);

  return (
    <section aria-labelledby={PAGE_HEADING_ID} aria-busy={state.status === 'loading'}>
      <Grid>
        <Column sm={4} md={8} lg={16} className="page-section">
          <Stack gap={5}>
            <Button kind="ghost" size="md" renderIcon={ArrowLeft} onClick={onBack}>
              {backLabel}
            </Button>
            <div>
              <h2 id={PAGE_HEADING_ID} className="section-heading" tabIndex={-1}>
                {leg ? `${title} of ${leg.serviceName}` : title}
              </h2>
              {leg && (
                <>
                  <p className="journey-line">
                    {formatDate(leg.serviceDate)}, {describeRoute(leg)}
                  </p>
                  <p className="helper-text">{describeProvenance(leg.provenance)}</p>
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
                      document.getElementById(PAGE_HEADING_ID)?.focus();
                    }}
                  >
                    Try again
                  </Button>
                )}
              </>
            )}
          </Stack>
        </Column>
        {journey && children(journey)}
      </Grid>
    </section>
  );
}
