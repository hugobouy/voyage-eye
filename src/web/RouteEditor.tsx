import { Column, Stack } from '@carbon/react';
import { useState } from 'react';
import type { SavedLeg } from '../core/api.ts';
import type { LngLat } from '../core/journey.ts';
import type { ViaPoint } from '../core/path.ts';
import { CreateVideoButton } from './CreateVideoButton.tsx';
import { RouteMap } from './RouteMap.tsx';
import { RouteStatus } from './RouteStatus.tsx';
import { describeViaPoint } from './route-text.ts';
import { useRoute } from './use-route.ts';
import { ViaPointList } from './ViaPointList.tsx';
import { addViaPoint, moveViaPoint, removeViaPoint } from './via-points.ts';

/** Until the video shows all legs. */
export const NO_VIDEO_YET = 'A journey with several legs cannot be made into a video yet.';

interface Props {
  journeyId: string;
  leg: SavedLeg;
  isOnlyLeg: boolean;
  /** By leg: via points that could not be saved. */
  unsavedVia: Map<string, ViaPoint[]>;
  onViaSaved: (via: ViaPoint[]) => void;
  isBackFromVideo: boolean;
}

/** The map of a leg, with the via points that correct its route. */
export function RouteEditor({ journeyId, leg, isOnlyLeg, unsavedVia, onViaSaved, isBackFromVideo }: Props) {
  const { calls } = leg;
  const { route, status, change, retry } = useRoute(journeyId, leg, { unsavedVia, onViaSaved });
  const [announcement, setAnnouncement] = useState('');

  function add(position: LngLat) {
    const next = addViaPoint(calls, route, position);
    const index = next.via.findIndex((point) => !route.via.includes(point));
    const added = next.via[index];
    change(next);
    if (added) setAnnouncement(`${describeViaPoint(calls, added, index)}, added.`);
  }

  function move(index: number, position: LngLat) {
    change(moveViaPoint(route, index, position));
    setAnnouncement(`Via point ${index + 1} moved.`);
  }

  function remove(index: number) {
    change(removeViaPoint(route, index));
    setAnnouncement(`Via point ${index + 1} removed.`);
  }

  return (
    <>
      <Column sm={4} md={8} lg={{ span: 11, offset: 5 }} className="page-section route-page__map">
        <RouteMap
          mode={leg.mode}
          calls={calls}
          route={route}
          isOutdated={status.kind !== 'found'}
          onAdd={add}
          onMove={move}
        />
      </Column>
      <Column sm={4} md={8} lg={5} className="page-section">
        <Stack gap={7}>
          {!isOnlyLeg && <h3 className="section-heading">Route of {leg.serviceName}</h3>}
          <RouteStatus status={status} leg={leg} path={route.path} onRetry={retry} />
          {isOnlyLeg ? (
            <CreateVideoButton
              journeyId={journeyId}
              isReady={status.kind === 'found'}
              isBackFromVideo={isBackFromVideo}
            />
          ) : (
            <p className="helper-text">{NO_VIDEO_YET}</p>
          )}
          <ViaPointList calls={calls} via={route.via} onRemove={remove} />
        </Stack>
        <p role="status" className="cds--visually-hidden">
          {announcement}
        </p>
      </Column>
    </>
  );
}
