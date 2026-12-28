import { ArrowLeft } from '@carbon/icons-react';
import { Button, InlineNotification, SkeletonText, Stack } from '@carbon/react';
import { useEffect } from 'react';
import { JourneyTabs } from './JourneyTabs.tsx';
import { routeName } from './journey-text.ts';
import { failureMessage } from './route-text.ts';
import { useJourney } from './use-journey.ts';
import { closeJourney, type OpenJourney } from './use-open-journey.ts';
import { useFormat } from './use-settings.ts';

export const PAGE_HEADING_ID = 'journey-page-heading';

interface Props extends OpenJourney {
  /** Behind "What is covered". */
  isHidden: boolean;
  /** The legs or their routes changed, so the list of journeys is out of date. Also called after leaving the page. */
  onChanged: () => void;
  onExporting: (isExporting: boolean) => void;
}

/** Loads a journey, and shows what it is above its two tabs. */
export function JourneyPage({ id, view, isHidden, onChanged, onExporting }: Props) {
  const { state, retry, update } = useJourney(id);
  const format = useFormat();
  const journey = state.status === 'ready' ? state.journey : null;

  const hasFailed = state.status === 'failed';
  // The link that opened this page is now hidden, and has lost the focus. So has everything on the page when the journey
  // turns out to be deleted.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a failure removes what had the focus
  useEffect(() => document.getElementById(PAGE_HEADING_ID)?.focus(), [hasFailed]);

  return (
    <section aria-labelledby={PAGE_HEADING_ID} aria-busy={state.status === 'loading'} className="journey-page">
      {/* All of the page is in the column, which scrolls. The map or the preview is placed beside it, and does not. */}
      <div className="journey-page__side">
        <div className="journey-page__header">
          <Button className="back-button" kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={closeJourney}>
            <span className="cds--visually-hidden">Back to </span>
            Journeys
          </Button>
          <Stack gap={5}>
            <h2 id={PAGE_HEADING_ID} className="journey-page__title" tabIndex={-1}>
              {journey ? routeName(journey) : 'Journey'}
            </h2>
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
        </div>
        {journey && (
          <JourneyTabs
            journey={journey}
            update={update}
            view={view}
            isHidden={isHidden}
            onChanged={onChanged}
            onExporting={onExporting}
          />
        )}
      </div>
    </section>
  );
}
