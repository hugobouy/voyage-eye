import { Column, Stack } from '@carbon/react';
import { useState } from 'react';
import type { SavedLeg } from '../core/api.ts';
import type { LngLat } from '../core/journey.ts';
import { CreateVideoButton } from './CreateVideoButton.tsx';
import { RouteMap } from './RouteMap.tsx';
import { RouteStatus } from './RouteStatus.tsx';
import { describeViaPoint } from './route-text.ts';
import { useRoute } from './use-route.ts';
import { ViaPointList } from './ViaPointList.tsx';
import { addViaPoint, moveViaPoint, removeViaPoint } from './via-points.ts';

interface Props {
  journeyId: string;
  leg: SavedLeg;
  isBackFromVideo: boolean;
}

/** The map of a leg, with the via points that correct its route. */
export function RouteEditor({ journeyId, leg, isBackFromVideo }: Props) {
  const { calls } = leg;
  const { route, status, change, retry } = useRoute(journeyId, leg);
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
      <Column sm={4} md={8} lg={11} className="page-section">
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
          <RouteStatus status={status} leg={leg} path={route.path} onRetry={retry} />
          <CreateVideoButton
            journeyId={journeyId}
            isReady={status.kind === 'found'}
            isBackFromVideo={isBackFromVideo}
          />
          <ViaPointList calls={calls} via={route.via} onRemove={remove} />
        </Stack>
        <p role="status" className="cds--visually-hidden">
          {announcement}
        </p>
      </Column>
    </>
  );
}
