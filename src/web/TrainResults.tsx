import { WarningAlt } from '@carbon/icons-react';
import { Button, ContainedList, ContainedListItem, InlineNotification, Stack } from '@carbon/react';
import { type RefObject, useId, useRef, useState } from 'react';
import type { FoundTrain, SavedJourney, TrainSearchResult } from '../core/api.ts';
import { formatDate } from '../core/format.ts';
import { courseOf, MAX_LEGS } from '../core/legs.ts';
import { trainTexts } from '../scene/texts.ts';
import { ApiFailure, type SaveTarget, saveTrain } from './api.ts';
import { CoverageLink } from './CoverageView.tsx';
import { countTrains, describeStops, describeTimes } from './journey-text.ts';
import { describeLostVia } from './leg-text.ts';
import { describeMissingRoute } from './route-text.ts';
import { openJourney } from './use-open-journey.ts';
import { useFormat } from './use-settings.ts';
import { useStopsWithoutTrack } from './use-stops-without-track.ts';
import type { Search } from './use-train-search.ts';

interface Props {
  headingId: string;
  target: SaveTarget;
  /** Shared by all trains when only one may be saved. */
  saveLock: RefObject<boolean> | undefined;
  search: Search;
  result: TrainSearchResult;
  /** Journeys deleted since the page was opened: their trains can be saved again. */
  deletedIds: ReadonlySet<string> | undefined;
  onSaved: (journey: SavedJourney) => void;
  onEnterByHand: () => void;
}

export function TrainResults({ headingId, search, result, onEnterByHand, ...row }: Props) {
  const { trains, timetables } = result;
  const format = useFormat();
  const searched = timetables.filter(({ snapshotDate }) => snapshotDate);
  const { isChecking, withoutTrack } = useStopsWithoutTrack(search.query, trains.length > 0);
  const missing = timetables.filter(({ snapshotDate }) => !snapshotDate).map(({ name }) => name);

  return (
    <section aria-labelledby={headingId}>
      <Stack gap={5}>
        <div>
          <h3 id={headingId} className="journey-heading">
            {search.from.name} to {search.to.name}
          </h3>
          <p className="journey-line" role="status">
            {formatDate(search.query.date, format)}:{' '}
            {trains.length === 0 ? 'no train found' : countTrains(trains.length)}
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
            <ContainedList aria-labelledby={headingId}>
              {trains.map((train) => (
                <ContainedListItem key={train.id}>
                  <TrainRow
                    train={train}
                    search={search}
                    warning={describeMissingRoute(train.leg.calls, withoutTrack)}
                    {...row}
                  />
                </ContainedListItem>
              ))}
            </ContainedList>
          </>
        ) : (
          <p>
            {searched.length > 0 && 'Only direct trains are searched. Check the stations and the date. '}
            <CoverageLink /> tells which trains and dates can be found.
          </p>
        )}
        <div>
          <p className="helper-text">Your train is not here?</p>
          <Button kind="ghost" size="sm" onClick={onEnterByHand}>
            Enter it by hand
          </Button>
        </div>
        {searched.map(({ name, credit, snapshotDate }) => (
          <p key={name} className="helper-text">
            Timetable: {credit}, saved on {formatDate(snapshotDate ?? '', format)}
          </p>
        ))}
      </Stack>
    </section>
  );
}

const listNames = new Intl.ListFormat('en-GB', { type: 'conjunction' });

function countWithoutRoute(trains: FoundTrain[], withoutTrack: ReadonlySet<string>): string | undefined {
  const count = trains.filter(({ leg }) => describeMissingRoute(leg.calls, withoutTrack)).length;
  return count > 0
    ? `Route not available for ${count} of ${countTrains(trains.length)}. Saving is still possible.`
    : undefined;
}

type SaveState = 'idle' | 'saving' | 'unreachable' | 'train-gone' | 'leg-gone' | 'full' | 'failed';

const messages: Partial<Record<SaveState, string>> = {
  unreachable: 'Not saved: cannot reach the local server. Check that Voyage Eye is still running.',
  'train-gone': 'Not saved: the timetable has changed. Search again.',
  'leg-gone': 'Not saved: this journey, or this leg of it, no longer exists. It may have been deleted in another tab.',
  full: `Not saved: a journey has at most ${MAX_LEGS} legs.`,
  failed: 'Not saved: something went wrong in the local server. Its log has the details.',
};

function stateAfter(error: unknown): SaveState {
  if (!(error instanceof ApiFailure)) return 'unreachable';
  switch (error.code) {
    case 'unreachable':
      return 'unreachable';
    case 'not-found':
      return error.field === 'trainId' ? 'train-gone' : 'leg-gone';
    case 'conflict':
      return 'full';
    default:
      return 'failed';
  }
}

const buttonTexts: Record<SaveTarget['kind'], string> = {
  'new-journey': 'Save',
  'new-leg': 'Add',
  change: 'Use this train',
};

type RowProps = Pick<Props, 'search' | 'target' | 'saveLock' | 'deletedIds' | 'onSaved'> & {
  train: FoundTrain;
  warning: string | undefined;
};

function TrainRow({ train, search, target, saveLock, warning, deletedIds, onSaved }: RowProps) {
  const { leg } = train;
  const changed = target.kind === 'change' ? target.leg : undefined;
  const lostVia = changed && describeLostVia(changed, changed.via.length, courseOf(leg));
  const warnings = [warning, lostVia].filter((text) => text !== undefined);
  const warningId = useId();
  const [state, setState] = useState<SaveState>('idle');
  const [lastSavedId, setLastSavedId] = useState<string | null>(null);
  const savedId = lastSavedId && !deletedIds?.has(lastSavedId) ? lastSavedId : null;
  // Locks at once, unlike the state above: a second click before the next render would save the journey twice.
  const ownLock = useRef(false);
  const isLocked = saveLock ?? ownLock;

  async function save() {
    if (isLocked.current) return;
    isLocked.current = true;
    setState('saving');
    try {
      const saved = await saveTrain({ ...search.query, trainId: train.id }, target);
      if (target.kind === 'new-journey') setLastSavedId(saved.id);
      setState('idle');
      onSaved(saved);
    } catch (error) {
      setState(stateAfter(error));
    } finally {
      isLocked.current = false;
    }
  }

  return (
    <div className="train-row">
      <div>
        <h4 className="journey-heading">
          {describeTimes(leg)}, {trainTexts(leg).join(', ')}
        </h4>
        <p className="journey-line">{describeStops(leg)}</p>
        <div id={warningId}>
          {warnings.map((text) => (
            <p key={text} className="row-warning">
              <WarningAlt aria-hidden />
              {text}
            </p>
          ))}
        </div>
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
        aria-describedby={warnings.length > 0 ? warningId : undefined}
        onClick={() => (savedId ? openJourney(savedId) : save())}
      >
        {savedId ? 'Show route' : state === 'saving' ? 'Saving…' : buttonTexts[target.kind]}
        <span className="cds--visually-hidden">
          {' '}
          {leg.serviceName}, {describeTimes(leg)}
        </span>
      </Button>
    </div>
  );
}
