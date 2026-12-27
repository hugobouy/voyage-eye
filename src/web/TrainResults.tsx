import { WarningAlt } from '@carbon/icons-react';
import { Button, ContainedList, ContainedListItem, InlineNotification, Stack } from '@carbon/react';
import { useId, useRef, useState } from 'react';
import type { FoundTrain, TrainSearchResult } from '../core/api.ts';
import { trainTexts } from '../scene/texts.ts';
import { failureCode, saveTrain } from './api.ts';
import { countTrains, describeStops, describeTimes, formatDate } from './journey-text.ts';
import { describeMissingRoute } from './route-text.ts';
import { openJourney } from './use-open-journey.ts';
import { useStopsWithoutTrack } from './use-stops-without-track.ts';
import type { Search } from './use-train-search.ts';

const HEADING_ID = 'trains-found';

interface Props {
  search: Search;
  result: TrainSearchResult;
  /** Journeys deleted since the page was opened: their trains can be saved again. */
  deletedIds: ReadonlySet<string>;
  onSaved: () => void;
  onEnterByHand: () => void;
}

export function TrainResults({ search, result, deletedIds, onSaved, onEnterByHand }: Props) {
  const { trains, timetables } = result;
  const searched = timetables.filter(({ snapshotDate }) => snapshotDate);
  const { isChecking, withoutTrack } = useStopsWithoutTrack(search.query, trains.length > 0);
  const missing = timetables.filter(({ snapshotDate }) => !snapshotDate).map(({ name }) => name);

  return (
    <section aria-labelledby={HEADING_ID}>
      <Stack gap={5}>
        <div>
          <h3 id={HEADING_ID} className="journey-heading">
            {search.from.name} to {search.to.name}
          </h3>
          <p className="journey-line" role="status">
            {formatDate(search.query.date)}: {trains.length === 0 ? 'no train found' : countTrains(trains.length)}
          </p>
        </div>
        {missing.length > 0 && (
          <InlineNotification
            className="notification"
            kind="warning"
            role="status"
            title={searched.length > 0 ? 'Some trains may be missing' : 'No timetable for this date'}
            subtitle={`No saved timetable covers this date for ${listNames.format(missing)}.`}
            lowContrast
            hideCloseButton
          />
        )}
        {trains.length > 0 ? (
          <>
            <div>
              <p className="helper-text">
                Planned times, in local time at each station. A timetable is not proof that a train ran.
              </p>
              <p className="helper-text" role="status">
                {isChecking ? 'Checking which routes are available…' : countWithoutRoute(trains, withoutTrack)}
              </p>
            </div>
            <ContainedList aria-labelledby={HEADING_ID}>
              {trains.map((train) => (
                <ContainedListItem key={train.id}>
                  <TrainRow
                    train={train}
                    search={search}
                    warning={describeMissingRoute(train.journey.calls, withoutTrack)}
                    deletedIds={deletedIds}
                    onSaved={onSaved}
                  />
                </ContainedListItem>
              ))}
            </ContainedList>
          </>
        ) : (
          searched.length > 0 && <p>Only direct trains are searched. Check the stations and the date.</p>
        )}
        <div>
          <p className="helper-text">Your train is not here?</p>
          <Button kind="ghost" size="sm" onClick={onEnterByHand}>
            Enter it by hand
          </Button>
        </div>
        {searched.map(({ name, credit, snapshotDate }) => (
          <p key={name} className="helper-text">
            Timetable: {credit}, saved on {formatDate(snapshotDate ?? '')}
          </p>
        ))}
      </Stack>
    </section>
  );
}

const listNames = new Intl.ListFormat('en-GB', { type: 'conjunction' });

function countWithoutRoute(trains: FoundTrain[], withoutTrack: ReadonlySet<string>): string | undefined {
  const count = trains.filter(({ journey }) => describeMissingRoute(journey.calls, withoutTrack)).length;
  return count > 0
    ? `Route not available for ${count} of ${countTrains(trains.length)}. Saving is still possible.`
    : undefined;
}

type SaveState = 'idle' | 'saving' | 'unreachable' | 'gone' | 'failed';

const messages: Partial<Record<SaveState, string>> = {
  unreachable: 'Not saved: cannot reach the local server. Check that Voyage Eye is still running.',
  gone: 'Not saved: the timetable has changed. Search again.',
  failed: 'Not saved: something went wrong in the local server. Its log has the details.',
};

type RowProps = Pick<Props, 'search' | 'deletedIds' | 'onSaved'> & { train: FoundTrain; warning: string | undefined };

function TrainRow({ train, search, warning, deletedIds, onSaved }: RowProps) {
  const { journey } = train;
  const warningId = useId();
  const [state, setState] = useState<SaveState>('idle');
  const [lastSavedId, setLastSavedId] = useState<string | null>(null);
  const savedId = lastSavedId && !deletedIds.has(lastSavedId) ? lastSavedId : null;
  // Locks at once, unlike the state above: a second click before the next render would save the journey twice.
  const isLocked = useRef(false);

  async function save() {
    if (isLocked.current) return;
    isLocked.current = true;
    setState('saving');
    try {
      const saved = await saveTrain({ ...search.query, trainId: train.id });
      setLastSavedId(saved.id);
      setState('idle');
      onSaved();
    } catch (error) {
      const code = failureCode(error);
      setState(code === 'unreachable' ? 'unreachable' : code === 'not-found' ? 'gone' : 'failed');
    } finally {
      isLocked.current = false;
    }
  }

  return (
    <div className="train-row">
      <div>
        <h4 className="journey-heading">
          {describeTimes(journey)}, {trainTexts(journey).join(', ')}
        </h4>
        <p className="journey-line">{describeStops(journey)}</p>
        {warning && (
          <p id={warningId} className="train-row__warning">
            <WarningAlt aria-hidden />
            {warning}
          </p>
        )}
        <p className="train-row__error" role="alert">
          {messages[state]}
        </p>
        <p className="helper-text" role="status">
          {savedId && 'Saved in your journeys.'}
        </p>
      </div>
      {/* The same button before and after, so that it keeps the focus. */}
      <Button
        kind="tertiary"
        size="sm"
        aria-disabled={state === 'saving'}
        aria-describedby={warning && warningId}
        onClick={() => (savedId ? openJourney(savedId) : save())}
      >
        {savedId ? 'Show route' : state === 'saving' ? 'Saving…' : 'Save'}
        <span className="cds--visually-hidden">
          {' '}
          {journey.serviceName}, {describeTimes(journey)}
        </span>
      </Button>
    </div>
  );
}
