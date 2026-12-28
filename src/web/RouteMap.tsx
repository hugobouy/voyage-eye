import { Add } from '@carbon/icons-react';
import { Button, InlineLoading, InlineNotification } from '@carbon/react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { TextFormat } from '../core/format.ts';
import type { LngLat, Mode } from '../core/journey.ts';
import { type LookChoice, type LookId, routeMapLookOf } from '../scene/looks.ts';
import type { LegRoute } from './leg-routes.ts';
import { MapLook } from './MapLook.tsx';
import type { RouteMapHandle } from './route-map.ts';
import { mapColours } from './route-map-style.ts';
import { NEAR_RAILWAY } from './route-text.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import { useFormat } from './use-settings.ts';
import { MAX_VIA_POINTS } from './via-points.ts';

const HELP_ID = 'via-help';
export const MAP_ID = 'route-map';

interface Props {
  /** All legs, in travel order. */
  legRoutes: LegRoute[];
  /** The leg whose via points can be changed. */
  selected: LegRoute;
  /** Those of the video. */
  colours: LookChoice;
  /** Missing while the look cannot be changed. */
  onChangeLook: ((look: LookId) => void) | undefined;
  /** Moves the map to a leg, or to the whole journey. A new object moves it again. */
  zoomTo: { legId: string | null } | null;
  /** Why no via point can be placed or moved now. The map itself can still be moved. */
  lockedText: string | undefined;
  onAdd: (position: LngLat) => void;
  onMove: (index: number, position: LngLat) => void;
}

export function RouteMap({ legRoutes, selected, colours, onChangeLook, zoomTo, lockedText, onAdd, onMove }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<RouteMapHandle | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [isCloseEnough, setIsCloseEnough] = useState(false);
  const [isAiming, setIsAiming] = useState(false);
  const focusAfterRender = useFocusAfterRender();
  const format = useFormat();
  const { mode, id: selectedId } = selected.leg;
  const { look, routeColour } = colours;
  const isLocked = lockedText !== undefined;
  const isFull = selected.route.via.length >= MAX_VIA_POINTS;

  const add = useEffectEvent((position: LngLat) => {
    if (!isFull) onAdd(position);
  });
  const move = useEffectEvent(onMove);
  const atStart = useEffectEvent(() => ({ content: { legRoutes, selectedId, isLocked }, look: colours }));

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt means "load the map again"
  useEffect(() => {
    let isCurrent = true;
    let created: RouteMapHandle | undefined;
    import('./route-map.ts')
      .then(({ createRouteMap }) => {
        if (!isCurrent || !container.current) return;
        created = createRouteMap({
          container: container.current,
          ...atStart(),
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
  }, [attempt]);

  // One map for all legs: a new one would be blank for a moment.
  useEffect(() => map?.show({ legRoutes, selectedId, isLocked }), [map, legRoutes, selectedId, isLocked]);
  useEffect(() => map?.setLook({ look, routeColour }), [map, look, routeColour]);
  // After the first line above, so that the leg is on the map.
  useEffect(() => {
    if (zoomTo) map?.goTo(zoomTo.legId);
  }, [map, zoomTo]);

  function retry() {
    setStatus('loading');
    setAttempt((count) => count + 1);
    focusAfterRender(MAP_ID);
  }

  return (
    <div className="map-area">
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
      <section
        id={MAP_ID}
        aria-label="Map"
        tabIndex={-1}
        className="route-map"
        style={mapColours(routeMapLookOf(colours))}
        hidden={status === 'failed'}
      >
        <MapLook look={look} onChange={onChangeLook} />
        <div ref={container} className="route-map__canvas" />
        {status === 'loading' && <InlineLoading className="route-map__loading" description="Loading the map…" />}
        {isAiming && isCloseEnough && <Add className="route-map__centre" size={32} aria-hidden />}
      </section>
      <p id={HELP_ID} className="helper-text">
        {lockedText ?? helpText(mode, isCloseEnough, isFull, format)}
      </p>
      <Button
        kind="tertiary"
        size="md"
        renderIcon={Add}
        aria-describedby={HELP_ID}
        disabled={status !== 'ready' || !isCloseEnough || isFull || isLocked}
        onClick={() => map && onAdd(map.centre())}
        onFocus={() => setIsAiming(true)}
        onBlur={() => setIsAiming(false)}
        onMouseEnter={() => setIsAiming(true)}
        onMouseLeave={() => setIsAiming(false)}
      >
        Add at the map centre
      </Button>
    </div>
  );
}

function helpText(mode: Mode, isCloseEnough: boolean, isFull: boolean, format: TextFormat): string {
  if (isFull) return `A route can have ${MAX_VIA_POINTS} via points at most. Remove one to add another.`;
  const howToMove =
    'Drag a via point to move it. With the keyboard, move the map with the arrow keys, then add a via point at its centre.';
  if (mode !== 'rail')
    return `To bring the line closer to the way you went, click the map there: this adds a via point. ${howToMove}`;
  return isCloseEnough
    ? `If the line is wrong, click the railway the train took: this adds a via point. ${howToMove}`
    : `To correct the line, first zoom in: via points must be within ${NEAR_RAILWAY[format.distance]} of a railway, which is too small to aim at from here. Click the map or use its + button.`;
}
