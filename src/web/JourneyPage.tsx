import { ArrowLeft } from '@carbon/icons-react';
import { Button, Column, Grid, InlineNotification, SkeletonText, Stack } from '@carbon/react';
import { type ReactNode, useEffect } from 'react';
import type { SavedJourney } from '../core/api.ts';
import { formatDate } from '../core/format.ts';
import { describeDates, describeLegs, describeProvenance, describeRoute, journeyName } from './journey-text.ts';
import { failureMessage } from './route-text.ts';
import { type JourneyUpdate, useJourney } from './use-journey.ts';
import { useFormat } from './use-settings.ts';

export const PAGE_HEADING_ID = 'journey-page-heading';

interface Props {
  id: string;
  /** What the page shows of the journey: "Route" becomes "Route of TGV INOUI 6607", or "Route from Paris to Dublin". */
  title: string;
  backLabel: string;
  onBack: () => void;
  /** The content, once the journey is loaded: columns of a grid. */
  children: (journey: SavedJourney, update: JourneyUpdate) => ReactNode;
}

/** Loads a journey, and shows what it is above the content of the page. */
export function JourneyPage({ id, title, backLabel, onBack, children }: Props) {
  const { state, retry, update } = useJourney(id);
  const format = useFormat();
  const journey = state.status === 'ready' ? state.journey : null;
  const onlyLeg = journey?.legs.length === 1 ? journey.legs[0] : undefined;

  const hasFailed = state.status === 'failed';
  // The button that opened this page is now gone or hidden, and has lost the focus. So has everything on the page when
  // the journey turns out to be deleted.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a failure removes what had the focus
  useEffect(() => document.getElementById(PAGE_HEADING_ID)?.focus(), [hasFailed]);

  return (
    <section aria-labelledby={PAGE_HEADING_ID} aria-busy={state.status === 'loading'}>
      <Grid className="route-page">
        <Column sm={4} md={8} lg={16} className="page-section">
          <Stack gap={5}>
            <Button kind="ghost" size="md" renderIcon={ArrowLeft} onClick={onBack}>
              {backLabel}
            </Button>
            <div>
              <h2 id={PAGE_HEADING_ID} className="section-heading" tabIndex={-1}>
                {journey ? `${title} ${onlyLeg ? 'of' : 'from'} ${journeyName(journey)}` : title}
              </h2>
              {onlyLeg && (
                <>
                  <p className="journey-line">
                    {formatDate(onlyLeg.serviceDate, format)}, {describeRoute(onlyLeg)}
                  </p>
                  <p className="helper-text">{describeProvenance(onlyLeg.provenance, format)}</p>
                </>
              )}
              {journey && !onlyLeg && (
                <p className="journey-line">
                  {describeDates(journey, format)}, {describeLegs(journey)}
                </p>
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
                      : failureMessage({ step: 'find', code: state.code }, [], format)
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
        {journey && children(journey, update)}
      </Grid>
    </section>
  );
}
