import { TrashCan } from '@carbon/icons-react';
import { Button, InlineNotification, RadioButton, RadioButtonGroup, SkeletonText, Stack } from '@carbon/react';
import { useState } from 'react';
import type { JourneySort, SavedJourney } from '../core/api.ts';
import { DeleteJourneyDialog } from './DeleteJourneyDialog.tsx';
import { JourneyPicture } from './JourneyPicture.tsx';
import { useJourneySort } from './journey-sort.ts';
import { describeDates, describeTransport, routeName } from './journey-text.ts';
import { describeTotalDistance } from './route-text.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import type { JourneysState } from './use-journeys.ts';
import { journeyAddress } from './use-open-journey.ts';
import { useFormat } from './use-settings.ts';

const HEADING_ID = 'your-journeys';
export const ADD_JOURNEY_ID = 'add-journey';

interface Props {
  state: JourneysState;
  onAdd: () => void;
  onRetry: () => void;
  onDeleted: (id: string) => void;
}

/** The first page: a tile for each journey. */
export function JourneyList({ state, onAdd, onRetry, onDeleted }: Props) {
  const [sort, setSort] = useJourneySort();
  const [toDelete, setToDelete] = useState<SavedJourney | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const focusAfterRender = useFocusAfterRender();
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
    setAnnouncement(`${routeName(journey)} deleted.`);
    focusAfterRender(neighbour ? deleteButtonId(neighbour) : HEADING_ID);
  }

  return (
    <section aria-labelledby={HEADING_ID} aria-busy={state.status === 'loading'}>
      <Stack gap={7}>
        <div className="journeys-header">
          <h2 id={HEADING_ID} className="page-title" tabIndex={-1}>
            Your journeys
          </h2>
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
          <Button id={ADD_JOURNEY_ID} onClick={onAdd}>
            Add a journey
          </Button>
        </div>
        {state.status === 'loading' && <SkeletonText paragraph lineCount={4} />}
        {failureCode && (
          <Stack gap={5}>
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
          </Stack>
        )}
        {state.status === 'ready' && !failureCode && journeys.length === 0 && (
          <p>No journeys yet. Add a past journey by train, ferry or bus to see its route and make its video.</p>
        )}
        {journeys.length > 0 && (
          <ul className="journey-tiles">
            {journeys.map((journey) => (
              <JourneyTile key={journey.id} journey={journey} onDelete={() => setToDelete(journey)} />
            ))}
          </ul>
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

function JourneyTile({ journey, onDelete }: { journey: SavedJourney; onDelete: () => void }) {
  const format = useFormat();
  const name = routeName(journey);
  const dates = describeDates(journey, format);
  return (
    <li className="journey-tile">
      <a id={tileId(journey.id)} className="journey-tile__link" href={journeyAddress(journey.id)}>
        <JourneyPicture journey={journey} />
        <div className="journey-tile__text">
          <h3 className="journey-tile__name">{name}</h3>
          <p className="journey-line">{describeTransport(journey)}</p>
          <p className="journey-tile__facts">
            <span>{dates}</span> <span>{describeTotalDistance(journey, format)}</span>
          </p>
        </div>
      </a>
      {/* Not inside the link, which would open the journey too. */}
      <div className="journey-tile__delete">
        <Button
          id={deleteButtonId(journey)}
          kind="ghost"
          size="sm"
          hasIconOnly
          renderIcon={TrashCan}
          iconDescription={`Delete ${name}, ${dates}`}
          tooltipAlignment="end"
          onClick={onDelete}
        />
      </div>
    </li>
  );
}

/** For when nothing better can receive the focus. */
export function focusJourneys() {
  document.getElementById(HEADING_ID)?.focus();
}

/** Gives the focus back to the journey that was open. */
export function focusJourney(id: string) {
  const target = document.getElementById(tileId(id)) ?? document.getElementById(HEADING_ID);
  target?.focus();
}

function tileId(id: string): string {
  return `journey-${id}`;
}

function deleteButtonId(journey: SavedJourney): string {
  return `delete-${journey.id}`;
}
