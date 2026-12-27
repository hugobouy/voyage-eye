import { Add } from '@carbon/icons-react';
import { Button, InlineLoading, InlineNotification, Stack } from '@carbon/react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Call, LngLat, Mode } from '../core/journey.ts';
import type { RouteMapHandle } from './route-map.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import { MAX_VIA_POINTS, type Route } from './via-points.ts';

const HELP_ID = 'via-help';
const MAP_ID = 'route-map';

interface Props {
  mode: Mode;
  calls: Call[];
  route: Route;
  /** The line is not the one for the present via points. */
  isOutdated: boolean;
  onAdd: (position: LngLat) => void;
  onMove: (index: number, position: LngLat) => void;
}

export function RouteMap({ mode, calls, route, isOutdated, onAdd, onMove }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<RouteMapHandle | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [isCloseEnough, setIsCloseEnough] = useState(false);
  const [isAiming, setIsAiming] = useState(false);
  const focusAfterRender = useFocusAfterRender();
  const isFull = route.via.length >= MAX_VIA_POINTS;

  const add = useEffectEvent((position: LngLat) => {
    if (!isFull) onAdd(position);
  });
  const move = useEffectEvent(onMove);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt means "load the map again"
  useEffect(() => {
    let isCurrent = true;
    let created: RouteMapHandle | undefined;
    import('./route-map.ts')
      .then(({ createRouteMap }) => {
        if (!isCurrent || !container.current) return;
        created = createRouteMap({
          container: container.current,
          calls,
          isRail: mode === 'rail',
          onAdd: (position) => add(position),
          onMove: (index, position) => move(index, position),
          onZoom: setIsCloseEnough,
          onLoad: () => setStatus('ready'),
          onFail: () => setStatus('failed'),
        });
        setMap(created);
      })
      // The code of the map could not be loaded, or the browser cannot draw it (no WebGL).
      .catch(() => isCurrent && setStatus('failed'));
    return () => {
      isCurrent = false;
      created?.remove();
      setMap(null);
    };
  }, [mode, calls, attempt]);

  useEffect(() => map?.show(route, isOutdated), [map, route, isOutdated]);

  function retry() {
    setStatus('loading');
    setAttempt((count) => count + 1);
    focusAfterRender(MAP_ID);
  }

  return (
    <Stack gap={5}>
      {status === 'failed' && (
        <>
          <InlineNotification
            className="notification"
            kind="error"
            role="alert"
            title="Map not loaded"
            subtitle="The background map comes from the internet. Check your connection, then try again."
            lowContrast
            hideCloseButton
          />
          <Button kind="tertiary" size="md" onClick={retry}>
            Load the map again
          </Button>
        </>
      )}
      <section id={MAP_ID} aria-label="Map" tabIndex={-1} className="route-map" hidden={status === 'failed'}>
        <div ref={container} className="route-map__canvas" />
        {status === 'loading' && <InlineLoading className="route-map__loading" description="Loading the map…" />}
        {isAiming && isCloseEnough && <Add className="route-map__centre" size={32} aria-hidden />}
      </section>
      <p id={HELP_ID} className="helper-text">
        {helpText(mode, isCloseEnough, isFull)}
      </p>
      <Button
        kind="tertiary"
        size="md"
        renderIcon={Add}
        aria-describedby={HELP_ID}
        disabled={status !== 'ready' || !isCloseEnough || isFull}
        onClick={() => map && onAdd(map.centre())}
        onFocus={() => setIsAiming(true)}
        onBlur={() => setIsAiming(false)}
        onMouseEnter={() => setIsAiming(true)}
        onMouseLeave={() => setIsAiming(false)}
      >
        Add at the map centre
      </Button>
    </Stack>
  );
}

function helpText(mode: Mode, isCloseEnough: boolean, isFull: boolean): string {
  if (isFull) return `A route can have ${MAX_VIA_POINTS} via points at most. Remove one to add another.`;
  const howToMove =
    'Drag a via point to move it. With the keyboard, move the map with the arrow keys, then add a via point at its centre.';
  if (mode !== 'rail')
    return `To bring the line closer to the way you went, click the map there: this adds a via point. ${howToMove}`;
  return isCloseEnough
    ? `If the line is wrong, click the railway the train took: this adds a via point. ${howToMove}`
    : 'To correct the line, first zoom in: via points must be within 500 m of a railway, which is too small to aim at from here. Click the map or use its + button.';
}
