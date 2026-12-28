import { Button, Stack } from '@carbon/react';
import { type ReactNode, useState } from 'react';
import type { LngLat } from '../core/journey.ts';
import type { LookChoice, LookId } from '../scene/looks.ts';
import type { LegRoute } from './leg-routes.ts';
import { describeMissingRoutes, legLabel } from './leg-text.ts';
import { RouteMap } from './RouteMap.tsx';
import { RouteStatus } from './RouteStatus.tsx';
import { describeViaPoint } from './route-text.ts';
import { openVideo } from './use-open-journey.ts';
import { ViaPointList } from './ViaPointList.tsx';
import { addViaPoint, moveViaPoint, type Route, removeViaPoint } from './via-points.ts';

interface Props {
  journeyId: string;
  /** All legs, in travel order. */
  legRoutes: LegRoute[];
  /** The one whose via points can be changed. */
  selected: LegRoute;
  /** Those of the video. */
  colours: LookChoice;
  onChangeLook: (look: LookId) => void;
  zoomTo: { legId: string | null } | null;
  /** The form of a leg has the whole column. The map stays, but only to look at: the form counts the via points. */
  isFormOpen: boolean;
  isExporting: boolean;
  /** The via points of the selected leg were changed. */
  onChange: (route: Route) => void;
  onRetry: () => void;
  /** The legs or the form, above the route of the selected leg. */
  children: ReactNode;
}

/** The map of a journey, with the via points that correct the route of the selected leg. */
export function RouteEditor(props: Props) {
  const {
    journeyId,
    legRoutes,
    selected,
    colours,
    onChangeLook,
    zoomTo,
    isFormOpen,
    isExporting,
    onChange,
    onRetry,
    children,
  } = props;
  const { leg, route, status } = selected;
  const { calls } = leg;
  const [announcement, setAnnouncement] = useState('');
  const hasSeveralLegs = legRoutes.length > 1;
  const missingRoutes = describeMissingRoutes(legRoutes);

  const lockedText = isExporting
    ? 'Via points can be changed again once the video is exported.'
    : isFormOpen
      ? 'Via points can be changed again once the form of the leg is closed.'
      : undefined;

  function add(position: LngLat) {
    const next = addViaPoint(calls, route, position);
    const index = next.via.findIndex((point) => !route.via.includes(point));
    const added = next.via[index];
    onChange(next);
    if (added) setAnnouncement(`${describeViaPoint(calls, added, index)}, added.`);
  }

  function move(index: number, position: LngLat) {
    onChange(moveViaPoint(route, index, position));
    setAnnouncement(`Via point ${index + 1} moved.`);
  }

  function remove(index: number) {
    onChange(removeViaPoint(route, index));
    setAnnouncement(`Via point ${index + 1} removed.`);
  }

  const makeVideo = (
    <Button size="md" disabled={Boolean(missingRoutes)} onClick={() => openVideo(journeyId)}>
      Make the video
    </Button>
  );

  return (
    <>
      {/* Disables every button and field in it. */}
      <fieldset className="journey-page__column" disabled={isExporting}>
        <Stack gap={7}>
          {children}
          {/* The video is about all legs, and the rest of this column about the selected one. */}
          {!isFormOpen && hasSeveralLegs && (
            <Stack gap={5}>
              {makeVideo}
              <p role="status" className="helper-text">
                {missingRoutes}
              </p>
            </Stack>
          )}
          {!isFormOpen && (
            <>
              {hasSeveralLegs && (
                <h3 className="journey-heading">Route of {legLabel(leg, legRoutes.indexOf(selected))}</h3>
              )}
              <RouteStatus status={status} leg={leg} path={route.path} onRetry={onRetry} />
              {!hasSeveralLegs && makeVideo}
              <ViaPointList calls={calls} via={route.via} onRemove={remove} />
            </>
          )}
        </Stack>
        <p role="status" className="cds--visually-hidden">
          {announcement}
        </p>
      </fieldset>
      <div className="journey-page__main">
        <RouteMap
          legRoutes={legRoutes}
          selected={selected}
          colours={colours}
          onChangeLook={isExporting ? undefined : onChangeLook}
          zoomTo={zoomTo}
          lockedText={lockedText}
          onAdd={add}
          onMove={move}
        />
      </div>
    </>
  );
}
