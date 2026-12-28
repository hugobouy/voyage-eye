import { TrashCan } from '@carbon/icons-react';
import {
  Button,
  ContainedList,
  ContainedListItem,
  InlineNotification,
  RadioButton,
  RadioButtonGroup,
  SkeletonText,
  Stack,
} from '@carbon/react';
import { useState } from 'react';
import type { JourneySort, SavedJourney, SavedLeg } from '../core/api.ts';
import { formatDate, type TextFormat } from '../core/format.ts';
import { trainTexts } from '../scene/texts.ts';
import { DeleteJourneyDialog } from './DeleteJourneyDialog.tsx';
import { useJourneySort } from './journey-sort.ts';
import {
  describeDates,
  describeLegs,
  describeProvenance,
  describeRoute,
  describeSource,
  describeStops,
  journeyName,
} from './journey-text.ts';
import { MODE_TEXTS } from './mode-text.ts';
import { describeTotalDistance } from './route-text.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import type { JourneysState } from './use-journeys.ts';
import { openJourney } from './use-open-journey.ts';
import { useFormat } from './use-settings.ts';

const HEADING_ID = 'your-journeys';

interface Props {
  state: JourneysState;
  onRetry: () => void;
  onDeleted: (id: string) => void;
}

export function JourneyList({ state, onRetry, onDeleted }: Props) {
  const [sort, setSort] = useJourneySort();
  const [toDelete, setToDelete] = useState<SavedJourney | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const focusAfterRender = useFocusAfterRender();
  const format = useFormat();
  const journeys = state.status === 'ready' ? state.journeys : [];
  const failureCode = state.status === 'loading' ? undefined : state.code;

  function cancelDelete(journey: SavedJourney) {
    setToDelete(null);
    focusAfterRender(deleteButtonId(journey));
  }

  function finishDelete(journey: SavedJourney) {
    const index = journeys.findIndex(({ id }) => id === journey.id);
    const neighbour = journeys[index + 1] ?? journeys[index - 1];
    setToDelete(null);
    onDeleted(journey.id);
    setAnnouncement(`${journeyName(journey)} deleted.`);
    focusAfterRender(neighbour ? deleteButtonId(neighbour) : HEADING_ID);
  }

  return (
    <section aria-labelledby={HEADING_ID} aria-busy={state.status === 'loading'}>
      <Stack gap={5}>
        <h2 id={HEADING_ID} className="section-heading" tabIndex={-1}>
          Your journeys
        </h2>
        {state.status === 'loading' && <SkeletonText paragraph lineCount={4} />}
        {failureCode && (
          <>
            <InlineNotification
              className="notification"
              kind="error"
              role="alert"
              title={state.status === 'ready' ? 'List not up to date' : 'Journeys not loaded'}
              subtitle={
                failureCode === 'unreachable'
                  ? 'Cannot reach the local server. Check that Voyage Eye is still running.'
                  : 'Something went wrong in the local server. Its log has the details.'
              }
              lowContrast
              hideCloseButton
            />
            <Button
              kind="tertiary"
              size="md"
              onClick={() => {
                onRetry();
                focusAfterRender(HEADING_ID);
              }}
            >
              Try again
            </Button>
          </>
        )}
        {state.status === 'ready' && !failureCode && journeys.length === 0 && (
          <p>No journeys yet. The ones you save will be listed here.</p>
        )}
        {journeys.length > 1 && (
          <RadioButtonGroup
            legendText="Sort by"
            name="journey-sort"
            valueSelected={sort}
            onChange={(value) => setSort(value as JourneySort)}
          >
            <RadioButton id="journey-sort-date" value="date" labelText="Date of travel" />
            <RadioButton id="journey-sort-added" value="added" labelText="Recently added" />
          </RadioButtonGroup>
        )}
        {journeys.length > 0 && (
          <ContainedList aria-labelledby={HEADING_ID}>
            {journeys.map((journey) => (
              <ContainedListItem
                key={journey.id}
                action={
                  <Button
                    id={deleteButtonId(journey)}
                    kind="ghost"
                    hasIconOnly
                    renderIcon={TrashCan}
                    iconDescription={`Delete ${nameAndDate(journey, format)}`}
                    tooltipAlignment="end"
                    onClick={() => setToDelete(journey)}
                  />
                }
              >
                <JourneySummary journey={journey} />
              </ContainedListItem>
            ))}
          </ContainedList>
        )}
      </Stack>
      <p role="status" className="cds--visually-hidden">
        {state.status === 'loading' ? 'Loading your journeys.' : announcement}
      </p>
      {toDelete && (
        <DeleteJourneyDialog
          journey={toDelete}
          onCancel={() => cancelDelete(toDelete)}
          onDeleted={() => finishDelete(toDelete)}
        />
      )}
    </section>
  );
}

/** Tells the buttons of the list apart. */
function nameAndDate(journey: SavedJourney, format: TextFormat): string {
  return `${journeyName(journey)}, ${describeDates(journey, format)}`;
}

function JourneySummary({ journey }: { journey: SavedJourney }) {
  const format = useFormat();
  const [first, ...others] = journey.legs;
  return (
    <>
      {first && others.length === 0 ? <OneLeg leg={first} /> : <SeveralLegs journey={journey} />}
      <p className="journey-line">{describeTotalDistance(journey, format)}</p>
      <Button
        id={routeButtonId(journey.id)}
        className="show-route"
        kind="tertiary"
        size="sm"
        onClick={() => openJourney(journey.id)}
      >
        Show route
        <span className="cds--visually-hidden"> of {nameAndDate(journey, format)}</span>
      </Button>
    </>
  );
}

function OneLeg({ leg }: { leg: SavedLeg }) {
  const format = useFormat();
  return (
    <>
      <h3 className="journey-name">{trainTexts(leg).join(', ')}</h3>
      <p className="journey-line">
        {MODE_TEXTS[leg.mode].label}, {formatDate(leg.serviceDate, format)}
      </p>
      <p className="journey-line">{describeRoute(leg)}</p>
      <p className="journey-line">{describeStops(leg)}</p>
      <p className="helper-text">{describeProvenance(leg.provenance, format)}</p>
    </>
  );
}

function SeveralLegs({ journey }: { journey: SavedJourney }) {
  const { legs } = journey;
  const format = useFormat();
  return (
    <>
      <h3 className="journey-name">{journeyName(journey)}</h3>
      <p className="journey-line">{describeDates(journey, format)}</p>
      <p className="journey-line">{describeLegs(journey)}</p>
      <ol>
        {legs.map((leg) => (
          <li key={leg.id} className="helper-text">
            {leg.serviceName}: {describeSource(leg.provenance, format)}
          </li>
        ))}
      </ol>
      {legs.some(({ provenance }) => provenance.kind === 'scheduled') && (
        <p className="helper-text">A timetable is what was planned, not proof that a train ran.</p>
      )}
    </>
  );
}

/** For when nothing better can receive the focus. */
export function focusJourneys() {
  document.getElementById(HEADING_ID)?.focus();
}

/** Gives the focus back to the journey whose route was open. */
export function focusJourney(id: string) {
  const target = document.getElementById(routeButtonId(id)) ?? document.getElementById(HEADING_ID);
  target?.focus();
}

function routeButtonId(id: string): string {
  return `route-${id}`;
}

function deleteButtonId(journey: SavedJourney): string {
  return `delete-${journey.id}`;
}
