import { Add, ArrowDown, ArrowUp, TrashCan, WarningAlt } from '@carbon/icons-react';
import { Button, ContainedList, ContainedListItem, InlineNotification, Stack } from '@carbon/react';
import { useRef, useState } from 'react';
import type { SavedJourney, SavedLeg } from '../core/api.ts';
import { formatDate, type TextFormat } from '../core/format.ts';
import { MAX_LEGS } from '../core/legs.ts';
import { trainTexts } from '../scene/texts.ts';
import { type FailureCode, failureCode, removeLeg, saveLegOrder } from './api.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { describeProvenance, describeRoute } from './journey-text.ts';
import type { LegRoute, RouteStatus } from './leg-routes.ts';
import { legLabel, legWarnings } from './leg-text.ts';
import { MODE_TEXTS } from './mode-text.ts';
import { MAP_ID } from './RouteMap.tsx';
import { failureMessage, failureTitle, NOW_AS_SAVED } from './route-text.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import { useFormat } from './use-settings.ts';

export const LEGS_HEADING_ID = 'legs';
export const ADD_LEG_ID = 'add-leg';

interface Props {
  journey: SavedJourney;
  /** The routes of its legs. */
  legRoutes: LegRoute[];
  /** The leg whose route can be corrected on the map. */
  selectedId: string;
  onSelect: (legId: string) => void;
  onAdd: () => void;
  onEdit: (leg: SavedLeg) => void;
  onChanged: (journey: SavedJourney) => void;
  /** The journey is no longer as shown here. */
  onOutdated: () => void;
}

/** The legs of a journey in travel order, and what can be done with each. */
export function LegList(props: Props) {
  const { journey, legRoutes, selectedId, onSelect, onAdd, onEdit, onChanged, onOutdated } = props;
  const { legs } = journey;
  const [toRemove, setToRemove] = useState<SavedLeg | null>(null);
  const [failure, setFailure] = useState<{ title: string; code: FailureCode } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const isMoving = useRef(false);
  const focusAfterRender = useFocusAfterRender();
  const format = useFormat();

  // Those on the page: the last ones may not be saved yet.
  const viaCountOf = (leg: SavedLeg) => legRoutes.find((each) => each.leg.id === leg.id)?.route.via.length ?? 0;

  // Two trains of one company can have the same name.
  const nameOf = (leg: SavedLeg, index: number) => (legs.length > 1 ? legLabel(leg, index) : leg.serviceName);

  function fail(title: string, code: FailureCode) {
    setFailure({ title, code });
    if (code === 'not-found' || code === 'conflict') onOutdated();
  }

  /** Does something else than what failed before, so its message goes. */
  function leaveFailure(next: () => void) {
    setFailure(null);
    next();
  }

  async function move(index: number, by: -1 | 1) {
    const leg = legs[index];
    if (!leg || isMoving.current) return;
    isMoving.current = true;
    setFailure(null);
    try {
      const ids = legs.map(({ id }) => id);
      const moved = await saveLegOrder(journey.id, ids.toSpliced(index, 1).toSpliced(index + by, 0, leg.id));
      onChanged(moved);
      const place = moved.legs.findIndex(({ id }) => id === leg.id);
      const hasWarnings = moved.legs.some((each, i) => legWarnings(moved.legs[i - 1], each, format).length > 0);
      setAnnouncement(
        `${leg.serviceName} is now leg ${place + 1} of ${legs.length}.${hasWarnings ? ' The list has warnings.' : ''}`,
      );
      // At the end of the list the button used is disabled and would lose the focus.
      const isAtEnd = place + by < 0 || place + by >= moved.legs.length;
      focusAfterRender(moveButtonId(leg.id, isAtEnd ? -by : by));
    } catch (error) {
      fail('Leg not moved', failureCode(error));
    } finally {
      isMoving.current = false;
    }
  }

  async function remove(leg: SavedLeg) {
    const index = legs.indexOf(leg);
    const neighbour = legs[index + 1] ?? legs[index - 1];
    try {
      onChanged(await removeLeg(journey.id, leg.id));
      if (leg.id === selectedId && neighbour) onSelect(neighbour.id);
      setFailure(null);
      setAnnouncement(`${leg.serviceName} removed.`);
    } catch (error) {
      const code = failureCode(error);
      // Something the user can try again, in the dialog.
      if (code !== 'not-found' && code !== 'conflict') throw error;
      fail('Leg not removed', code);
    }
    setToRemove(null);
    focusAfterRender(neighbour ? legHeadingId(neighbour.id) : LEGS_HEADING_ID);
  }

  return (
    <section aria-labelledby={LEGS_HEADING_ID}>
      <Stack gap={5}>
        <h3 id={LEGS_HEADING_ID} className="journey-heading" tabIndex={-1}>
          {legs.length === 1 ? '1 leg' : `${legs.length} legs`}
        </h3>
        {failure && (
          <InlineNotification
            className="notification"
            kind="error"
            role="alert"
            title={failure.title}
            subtitle={describeFailure(failure.code, format)}
            lowContrast
            onCloseButtonClick={() => {
              setFailure(null);
              focusAfterRender(LEGS_HEADING_ID);
            }}
          />
        )}
        <ContainedList aria-labelledby={LEGS_HEADING_ID}>
          {legs.map((leg, index) => (
            <ContainedListItem
              key={leg.id}
              className={legs.length > 1 && leg.id === selectedId ? 'leg-row leg-row--selected' : 'leg-row'}
            >
              <LegSummary
                leg={leg}
                previous={legs[index - 1]}
                number={index + 1}
                // The only leg has its status below the list.
                routeStatus={legs.length > 1 ? legRoutes[index]?.status : undefined}
              />
              <div className="leg-row__actions">
                {legs.length > 1 && (
                  <Button
                    kind="ghost"
                    size="sm"
                    aria-pressed={leg.id === selectedId}
                    onClick={() =>
                      leaveFailure(() => {
                        onSelect(leg.id);
                        // In a narrow window the map is below the legs.
                        document.getElementById(MAP_ID)?.scrollIntoView({ block: 'nearest' });
                      })
                    }
                  >
                    Show on the map
                    <span className="cds--visually-hidden"> {nameOf(leg, index)}</span>
                  </Button>
                )}
                <Button
                  id={changeButtonId(leg.id)}
                  kind="ghost"
                  size="sm"
                  onClick={() => leaveFailure(() => onEdit(leg))}
                >
                  Change
                  <span className="cds--visually-hidden"> {nameOf(leg, index)}</span>
                </Button>
                {/* The only leg cannot go: the user deletes the journey instead, from the list of journeys. */}
                {legs.length > 1 && (
                  <>
                    <Button
                      id={moveButtonId(leg.id, -1)}
                      kind="ghost"
                      size="sm"
                      hasIconOnly
                      renderIcon={ArrowUp}
                      iconDescription={`Move ${nameOf(leg, index)} up`}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    />
                    <Button
                      id={moveButtonId(leg.id, 1)}
                      kind="ghost"
                      size="sm"
                      hasIconOnly
                      renderIcon={ArrowDown}
                      iconDescription={`Move ${nameOf(leg, index)} down`}
                      disabled={index === legs.length - 1}
                      onClick={() => move(index, 1)}
                    />
                    <Button
                      id={removeButtonId(leg.id)}
                      kind="ghost"
                      size="sm"
                      hasIconOnly
                      renderIcon={TrashCan}
                      iconDescription={`Remove ${nameOf(leg, index)}`}
                      tooltipAlignment="end"
                      onClick={() => setToRemove(leg)}
                    />
                  </>
                )}
              </div>
            </ContainedListItem>
          ))}
        </ContainedList>
        {legs.length < MAX_LEGS ? (
          <Button id={ADD_LEG_ID} kind="tertiary" size="md" renderIcon={Add} onClick={() => leaveFailure(onAdd)}>
            Add a leg
          </Button>
        ) : (
          <p className="helper-text">A journey has at most {MAX_LEGS} legs.</p>
        )}
      </Stack>
      <p role="status" className="cds--visually-hidden">
        {announcement}
      </p>
      {toRemove && (
        <ConfirmDialog
          heading="Remove this leg?"
          action="Remove"
          actionRunning="Removing…"
          failureTitle="Leg not removed"
          onConfirm={() => remove(toRemove)}
          onCancel={() => {
            setToRemove(null);
            focusAfterRender(removeButtonId(toRemove.id));
          }}
        >
          {toRemove.serviceName}, {formatDate(toRemove.serviceDate, format)}, {describeRoute(toRemove)}
          {viaCountOf(toRemove) > 0 && ', with its via points'}. This cannot be undone.
        </ConfirmDialog>
      )}
    </section>
  );
}

interface SummaryProps {
  leg: SavedLeg;
  previous: SavedLeg | undefined;
  number: number;
  routeStatus: RouteStatus | undefined;
}

function LegSummary({ leg, previous, number, routeStatus }: SummaryProps) {
  const format = useFormat();
  const warnings = legWarnings(previous, leg, format);
  if (routeStatus?.kind === 'failed') warnings.push(`${failureTitle(routeStatus.failure)}.`);
  return (
    <>
      <h4 id={legHeadingId(leg.id)} className="journey-heading" tabIndex={-1}>
        {number}. {trainTexts(leg).join(', ')}
      </h4>
      <p className="journey-line">
        {MODE_TEXTS[leg.mode].label}, {formatDate(leg.serviceDate, format)}
      </p>
      <p className="journey-line">{describeRoute(leg)}</p>
      <p className="helper-text">{describeProvenance(leg.provenance, format)}</p>
      {warnings.map((warning) => (
        <p key={warning} className="row-warning">
          <WarningAlt aria-hidden />
          {warning}
        </p>
      ))}
    </>
  );
}

function describeFailure(code: FailureCode, format: TextFormat): string {
  if (code === 'conflict' || code === 'not-found') {
    return NOW_AS_SAVED;
  }
  return failureMessage({ step: 'find', code }, [], format);
}

export function legHeadingId(legId: string): string {
  return `leg-${legId}`;
}

export function changeButtonId(legId: string): string {
  return `change-${legId}`;
}

function removeButtonId(legId: string): string {
  return `remove-${legId}`;
}

function moveButtonId(legId: string, by: number): string {
  return `move-${legId}-${by < 0 ? 'up' : 'down'}`;
}
