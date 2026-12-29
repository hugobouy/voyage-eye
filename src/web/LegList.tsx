import { ArrowDown, ArrowUp, TrashCan, WarningAlt } from '@carbon/icons-react';
import { Button, InlineNotification } from '@carbon/react';
import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import type { SavedJourney, SavedLeg } from '../core/api.ts';
import { formatDate, type TextFormat } from '../core/format.ts';
import { MAX_LEGS } from '../core/legs.ts';
import { type FailureCode, failureCode, removeLeg, saveLegOrder } from './api.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { describeProvenance, describeRoute, describeTransport } from './journey-text.ts';
import { LegStops } from './LegStops.tsx';
import type { LegRoute } from './leg-routes.ts';
import { legLabel, legWarnings } from './leg-text.ts';
import { RouteStatus } from './RouteStatus.tsx';
import { countViaPoints, failureMessage, failureTitle, NOW_AS_SAVED } from './route-text.ts';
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
  /** Those of the selected leg, for its card. */
  viaPoints: ReactNode;
  /** While a video is being exported. The buttons are disabled by the group they are in. */
  isLocked: boolean;
  onSelect: (legId: string) => void;
  /** Finds the routes again that could not be found. */
  onRetry: () => void;
  onAdd: () => void;
  onEdit: (leg: SavedLeg) => void;
  onChanged: (journey: SavedJourney) => void;
  /** The journey is no longer as shown here. */
  onOutdated: () => void;
}

/** The legs of a journey in travel order, and what can be done with each. */
export function LegList(props: Props) {
  const {
    journey,
    legRoutes,
    selectedId,
    viaPoints,
    isLocked,
    onSelect,
    onRetry,
    onAdd,
    onEdit,
    onChanged,
    onOutdated,
  } = props;
  const { legs } = journey;
  const hasSeveral = legs.length > 1;
  const canSelect = hasSeveral && !isLocked;
  const [toRemove, setToRemove] = useState<SavedLeg | null>(null);
  const [failure, setFailure] = useState<{ title: string; code: FailureCode } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const isMoving = useRef(false);
  const focusAfterRender = useFocusAfterRender();
  const format = useFormat();

  // Those on the page: the last ones may not be saved yet.
  const viaCountOf = (leg: SavedLeg) => legRoutes.find((each) => each.leg.id === leg.id)?.route.via.length ?? 0;

  // Two trains of one company can have the same name.
  const nameOf = (leg: SavedLeg, index: number) => (hasSeveral ? legLabel(leg, index) : leg.serviceName);

  // The card of the leg before gets smaller, which can move this one out of sight.
  const lastSelectedId = useRef(selectedId);
  useEffect(() => {
    if (lastSelectedId.current === selectedId) return;
    lastSelectedId.current = selectedId;
    document.getElementById(cardId(selectedId))?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  /** Anywhere on a card, except on what has its own use, and not at the end of selecting some of its text. */
  function handleCardClick({ target }: MouseEvent, legId: string) {
    if (target instanceof Element && target.closest('button, a, .via-points')) return;
    if (document.getSelection()?.isCollapsed === false) return;
    leaveFailure(() => onSelect(legId));
  }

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
      <div className="leg-list">
        <h3 id={LEGS_HEADING_ID} className={hasSeveral ? 'journey-heading' : 'cds--visually-hidden'} tabIndex={-1}>
          {hasSeveral ? `${legs.length} legs` : '1 leg'}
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
        <ol className="leg-cards" aria-labelledby={LEGS_HEADING_ID}>
          {legs.map((leg, index) => {
            const isSelected = leg.id === selectedId;
            const legRoute = legRoutes.find((each) => each.leg.id === leg.id);
            const warnings = legWarnings(legs[index - 1], leg, format);
            // The selected one says more about it, below its stops.
            if (!isSelected && legRoute?.status.kind === 'failed') {
              warnings.push(`${failureTitle(legRoute.status.failure)}.`);
            }
            return (
              // Only a shorter way for the mouse: the button "Show on the map" is there for everyone.
              // biome-ignore lint/a11y/useKeyWithClickEvents: as above
              <li
                key={leg.id}
                id={cardId(leg.id)}
                className={[
                  'leg-card',
                  isSelected && hasSeveral && 'leg-card--selected',
                  canSelect && 'leg-card--selectable',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={canSelect ? (event) => handleCardClick(event, leg.id) : undefined}
              >
                <div className="leg-card__header">
                  <h4 id={legHeadingId(leg.id)} className="journey-heading" tabIndex={-1}>
                    {hasSeveral && `${index + 1}. `}
                    {describeTransport({ legs: [leg] })}
                  </h4>
                  <Button
                    id={changeButtonId(leg.id)}
                    kind="tertiary"
                    size="sm"
                    onClick={() => leaveFailure(() => onEdit(leg))}
                  >
                    Change
                    <span className="cds--visually-hidden"> {nameOf(leg, index)}</span>
                  </Button>
                </div>
                {/* The date of the only leg is below the name of the journey. */}
                {hasSeveral && <p className="helper-text">{formatDate(leg.serviceDate, format)}</p>}
                {isSelected ? (
                  <>
                    <LegStops calls={leg.calls} />
                    {viaPoints}
                  </>
                ) : (
                  <>
                    <p className="journey-line">{describeRoute(leg)}</p>
                    {viaCountOf(leg) > 0 && <p className="helper-text">{countViaPoints(viaCountOf(leg))}</p>}
                  </>
                )}
                {warnings.map((warning) => (
                  <p key={warning} className="row-warning">
                    <WarningAlt aria-hidden />
                    {warning}
                  </p>
                ))}
                {isSelected && (
                  <>
                    <p className="helper-text">{describeProvenance(leg.provenance, format)}.</p>
                    {legRoute && (
                      <RouteStatus status={legRoute.status} leg={leg} path={legRoute.route.path} onRetry={onRetry} />
                    )}
                  </>
                )}
                {/* The only leg cannot go: the user deletes the journey instead, from the list of journeys. */}
                {hasSeveral && (
                  <div className="leg-card__actions">
                    <Button
                      kind="ghost"
                      size="sm"
                      aria-pressed={isSelected}
                      onClick={() => leaveFailure(() => onSelect(leg.id))}
                    >
                      Show on the map
                      <span className="cds--visually-hidden"> {nameOf(leg, index)}</span>
                    </Button>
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
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {legs.length < MAX_LEGS ? (
          <Button id={ADD_LEG_ID} className="wide-button" kind="tertiary" size="md" onClick={() => leaveFailure(onAdd)}>
            Add a leg
          </Button>
        ) : (
          <p className="helper-text">A journey has at most {MAX_LEGS} legs.</p>
        )}
      </div>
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

function describeFailure(code: FailureCode, format: TextFormat): string {
  if (code === 'conflict' || code === 'not-found') {
    return NOW_AS_SAVED;
  }
  return failureMessage({ step: 'find', code }, [], format);
}

export function legHeadingId(legId: string): string {
  return `leg-${legId}`;
}

function cardId(legId: string): string {
  return `leg-card-${legId}`;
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
