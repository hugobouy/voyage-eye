import { Column, Stack } from '@carbon/react';
import { useState } from 'react';
import type { LngLat } from '../core/journey.ts';
import { CreateVideoButton } from './CreateVideoButton.tsx';
import type { LegRoute } from './leg-routes.ts';
import { describeMissingRoutes, legLabel } from './leg-text.ts';
import { RouteMap } from './RouteMap.tsx';
import { RouteStatus } from './RouteStatus.tsx';
import { describeViaPoint } from './route-text.ts';
import { ViaPointList } from './ViaPointList.tsx';
import { addViaPoint, moveViaPoint, type Route, removeViaPoint } from './via-points.ts';

interface Props {
  journeyId: string;
  /** All legs, in travel order. */
  legRoutes: LegRoute[];
  /** The one whose via points can be changed. */
  selected: LegRoute;
  zoomTo: { legId: string } | null;
  /** The via points of the selected leg were changed. */
  onChange: (route: Route) => void;
  onRetry: () => void;
  isBackFromVideo: boolean;
}

/** The map of a journey, with the via points that correct the route of the selected leg. */
export function RouteEditor({ journeyId, legRoutes, selected, zoomTo, onChange, onRetry, isBackFromVideo }: Props) {
  const { leg, route, status } = selected;
  const { calls } = leg;
  const [announcement, setAnnouncement] = useState('');
  const hasSeveralLegs = legRoutes.length > 1;
  const missingRoutes = describeMissingRoutes(legRoutes);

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

  const createVideo = (
    <CreateVideoButton journeyId={journeyId} isReady={!missingRoutes} isBackFromVideo={isBackFromVideo} />
  );

  return (
    <>
      <Column sm={4} md={8} lg={{ span: 11, offset: 5 }} className="page-section route-page__map">
        <RouteMap legRoutes={legRoutes} selected={selected} zoomTo={zoomTo} onAdd={add} onMove={move} />
      </Column>
      <Column sm={4} md={8} lg={5} className="page-section">
        <Stack gap={7}>
          {/* The video is about all legs, and the rest of this column about the selected one. */}
          {hasSeveralLegs && (
            <Stack gap={5}>
              {createVideo}
              <p role="status" className="helper-text">
                {missingRoutes}
              </p>
            </Stack>
          )}
          {hasSeveralLegs && <h3 className="journey-heading">Route of {legLabel(leg, legRoutes.indexOf(selected))}</h3>}
          <RouteStatus status={status} leg={leg} path={route.path} onRetry={onRetry} />
          {!hasSeveralLegs && createVideo}
          <ViaPointList calls={calls} via={route.via} onRemove={remove} />
        </Stack>
        <p role="status" className="cds--visually-hidden">
          {announcement}
        </p>
      </Column>
    </>
  );
}
