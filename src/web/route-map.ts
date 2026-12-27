import {
  type GeoJSONSource,
  type GeoJSONSourceSpecification,
  LngLatBounds,
  Map as MapLibreMap,
  type MapMouseEvent,
  Marker,
  NavigationControl,
  setWorkerUrl,
} from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Call, LngLat } from '../core/journey.ts';
import type { Route } from './via-points.ts';

// The map itself, without React. Load it with import(): MapLibre is large, and the first page does not need it.

// Vite moves MapLibre's files, so MapLibre cannot find its worker by itself.
setWorkerUrl(workerUrl);

const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
/** The source of roads, railways and labels in this style. */
const BASE_SOURCE = 'openmaptiles';
const FIT = { padding: 48, maxZoom: 14 };

/** Tracks are looked for within 500 m. Further out, that is less than 5 pixels: nobody can aim that well. */
const MIN_EDIT_ZOOM = 9;
/** Where a click zooms to when the map is further out. */
const CLICK_ZOOM = 10;

type GeoJSONData = GeoJSONSourceSpecification['data'];

interface Options {
  container: HTMLElement;
  calls: Call[];
  /** Via points of a train must be near a railway. Others can be anywhere. */
  isRail: boolean;
  onAdd: (position: LngLat) => void;
  onMove: (index: number, position: LngLat) => void;
  /** Whether the map is close enough to place via points. */
  onZoom: (canEdit: boolean) => void;
  onLoad: () => void;
  onFail: () => void;
}

export type RouteMapHandle = ReturnType<typeof createRouteMap>;

export function createRouteMap({ container, calls, isRail, onAdd, onMove, onZoom, onLoad, onFail }: Options) {
  const map = new MapLibreMap({
    container,
    style: STYLE_URL,
    bounds: boundsOf(calls.map(({ station }) => station.position)),
    fitBoundsOptions: FIT,
    attributionControl: { compact: false },
    locale: { 'Map.Title': 'Map of the route' },
    // A click has its own meaning here, see handleClick.
    doubleClickZoom: false,
    dragRotate: false,
    touchPitch: false,
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new NavigationControl({ showCompass: false }));

  const markers: Marker[] = [];
  let draggedMarker: Marker | null = null;
  let content: { route: Route; isOutdated: boolean } | null = null;
  let hasLayers = false;
  let hasTiles = false;
  // The view is fitted to the first line found, unless the user has already moved the map.
  let isFitted = false;

  const canEdit = () => !isRail || map.getZoom() >= MIN_EDIT_ZOOM;

  function applyZoom() {
    for (const marker of markers) marker.setDraggable(canEdit());
    map.getCanvas().style.cursor = canEdit() ? 'crosshair' : 'zoom-in';
    onZoom(canEdit());
  }

  function handleClick({ lngLat, originalEvent }: MapMouseEvent) {
    const isOnMarker = originalEvent.target instanceof Element && originalEvent.target.closest('.via-marker');
    if (isOnMarker) return;
    if (!canEdit()) map.easeTo({ around: lngLat, zoom: CLICK_ZOOM }, { originalEvent });
    // The second click of a double click would add the same point again.
    else if (originalEvent.detail < 2) onAdd(lngLat.wrap().toArray());
  }

  function addMarker(index: number): Marker {
    const element = document.createElement('div');
    element.className = 'via-marker';
    element.textContent = String(index + 1);
    // The list of via points says the same, and is what the keyboard uses.
    element.ariaHidden = 'true';
    const marker = new Marker({ element, draggable: canEdit() });
    marker.on('dragstart', () => {
      draggedMarker = marker;
    });
    marker.on('dragend', () => {
      draggedMarker = null;
      onMove(index, marker.getLngLat().wrap().toArray());
    });
    return marker;
  }

  function draw() {
    if (!content) return;
    const { route, isOutdated } = content;

    for (const marker of markers.splice(route.via.length)) marker.remove();
    route.via.forEach(({ position }, index) => {
      const marker = markers[index];
      if (!marker) markers.push(addMarker(index).setLngLat(position).addTo(map));
      // A new line can arrive while the user is dragging: leave the marker under the pointer.
      else if (marker !== draggedMarker) marker.setLngLat(position);
    });

    if (!hasLayers) return;
    const line = route.path?.line ?? [];
    map.getSource<GeoJSONSource>('route')?.setData(lineFeature(line));
    map.setPaintProperty('route', 'line-opacity', isOutdated ? 0.4 : 1);
    // In widths of the line. Its round ends make each dash one width longer.
    map.setPaintProperty('route', 'line-dasharray', route.path?.isIndicative ? [1.5, 2.5] : undefined);
    if (line.length > 0 && !isFitted) {
      isFitted = true;
      map.fitBounds(boundsOf(line), FIT);
    }
  }

  map.on('style.load', () => {
    addLayers(map, calls, isRail, container);
    hasLayers = true;
    draw();
  });
  map.on('movestart', (event) => {
    if (event.originalEvent) isFitted = true;
  });
  map.on('zoom', applyZoom);
  map.on('click', handleClick);
  // Until the first tile is there, the map is a blank box. After it, a missing tile is only a gap.
  map.on('sourcedata', (event) => {
    if (hasTiles || event.sourceId !== BASE_SOURCE || !event.tile) return;
    hasTiles = true;
    onLoad();
  });
  map.on('error', () => {
    if (!hasTiles) onFail();
  });
  applyZoom();

  return {
    /** An outdated line is dimmed, until the new one is found. */
    show(route: Route, isOutdated: boolean) {
      content = { route, isOutdated };
      draw();
    },
    centre: (): LngLat => map.getCenter().wrap().toArray(),
    remove: () => map.remove(),
  };
}

function addLayers(map: MapLibreMap, calls: Call[], isRail: boolean, container: HTMLElement) {
  const styles = getComputedStyle(container);
  const token = (name: string) => styles.getPropertyValue(`--cds-${name}`).trim();
  const firstLabel = map.getStyle().layers.find(({ type }) => type === 'symbol')?.id;

  // The style itself shows railways from zoom 13 only. The tiles have them from zoom 8.
  if (isRail)
    map.addLayer(
      {
        id: 'rail',
        type: 'line',
        source: BASE_SOURCE,
        'source-layer': 'transportation',
        filter: ['all', ['==', ['get', 'class'], 'rail'], ['!', ['has', 'service']]],
        paint: { 'line-color': token('border-strong-01'), 'line-width': 1 },
      },
      firstLabel,
    );
  map.addSource('route', { type: 'geojson', data: lineFeature([]) });
  map.addLayer(
    {
      id: 'route',
      type: 'line',
      source: 'route',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': token('interactive'), 'line-width': 4 },
    },
    firstLabel,
  );
  map.addSource('calls', { type: 'geojson', data: callFeatures(calls) });
  map.addLayer({
    id: 'calls',
    type: 'circle',
    source: 'calls',
    paint: {
      'circle-radius': 5,
      'circle-color': token('background'),
      'circle-stroke-color': token('text-primary'),
      'circle-stroke-width': 2,
    },
  });
  map.addLayer({
    id: 'call-names',
    type: 'symbol',
    source: 'calls',
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Bold'],
      'text-size': 14,
      'text-variable-anchor': ['left', 'right', 'top', 'bottom'],
      'text-radial-offset': 0.8,
      'text-justify': 'auto',
      // Where names are too close to each other, those of the departure and the arrival stay.
      'symbol-sort-key': ['get', 'priority'],
    },
    paint: { 'text-color': token('text-primary'), 'text-halo-color': token('background'), 'text-halo-width': 2 },
  });
}

function boundsOf(points: LngLat[]): LngLatBounds {
  return points.reduce((bounds, point) => bounds.extend(point), new LngLatBounds());
}

function lineFeature(coordinates: LngLat[]): GeoJSONData {
  return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } };
}

function callFeatures(calls: Call[]): GeoJSONData {
  return {
    type: 'FeatureCollection',
    features: calls.map(({ station }, index) => ({
      type: 'Feature',
      properties: { name: station.name, priority: index === 0 || index === calls.length - 1 ? 0 : 1 },
      geometry: { type: 'Point', coordinates: station.position },
    })),
  };
}
