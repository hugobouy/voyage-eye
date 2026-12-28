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
import type { LngLat } from '../core/journey.ts';
import type { LegRoute } from './leg-routes.ts';
import { type MapStation, mapStations } from './map-stations.ts';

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

interface MapContent {
  /** In travel order. */
  legRoutes: LegRoute[];
  /** The leg whose via points can be changed. */
  selectedId: string;
  /** No via point can be added or moved. */
  isLocked: boolean;
}

interface Options {
  container: HTMLElement;
  /** The map starts with a view of all legs. */
  content: MapContent;
  onAdd: (position: LngLat) => void;
  onMove: (index: number, position: LngLat) => void;
  /** Whether the map is close enough to place via points. */
  onZoom: (canEdit: boolean) => void;
  onLoad: () => void;
  onFail: () => void;
}

export type RouteMapHandle = ReturnType<typeof createRouteMap>;

export function createRouteMap({ container, content, onAdd, onMove, onZoom, onLoad, onFail }: Options) {
  let { legRoutes, selectedId, isLocked } = content;
  /** The leg to look at, or the whole journey. */
  let legInView: string | null = null;
  // Not while the page is hidden behind another one: MapLibre then takes a size of its own.
  const hasSize = () => container.clientWidth > 0;
  // The view is fitted again once the lines are found, unless the user has already moved the map.
  let isFitted = hasSize() && areSettled(legRoutes);

  const map = new MapLibreMap({
    container,
    style: STYLE_URL,
    bounds: boundsOf(legRoutes),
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
  let drawnStations = '';
  let hasLayers = false;
  let hasTiles = false;

  const selected = () => legRoutes.find(({ leg }) => leg.id === selectedId);
  // Via points of a train must be near a railway. Others can be anywhere.
  const isRail = () => selected()?.leg.mode === 'rail';
  const canEdit = () => !isRail() || map.getZoom() >= MIN_EDIT_ZOOM;

  function applyZoom() {
    for (const marker of markers) marker.setDraggable(!isLocked && canEdit());
    map.getCanvas().style.cursor = isLocked ? '' : canEdit() ? 'crosshair' : 'zoom-in';
    onZoom(canEdit());
  }

  function handleClick({ lngLat, originalEvent }: MapMouseEvent) {
    const isOnMarker = originalEvent.target instanceof Element && originalEvent.target.closest('.via-marker');
    if (isOnMarker || isLocked) return;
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
    const marker = new Marker({ element, draggable: !isLocked && canEdit() });
    marker.on('dragstart', () => {
      draggedMarker = marker;
    });
    marker.on('dragend', () => {
      draggedMarker = null;
      onMove(index, marker.getLngLat().wrap().toArray());
    });
    return marker;
  }

  function removeMarkers(from: number) {
    for (const marker of markers.splice(from)) marker.remove();
  }

  function draw() {
    const via = selected()?.route.via ?? [];
    removeMarkers(via.length);
    via.forEach(({ position }, index) => {
      const marker = markers[index];
      if (!marker) markers.push(addMarker(index).setLngLat(position).addTo(map));
      // A new line can arrive while the user is dragging: leave the marker under the pointer.
      else if (marker !== draggedMarker) marker.setLngLat(position);
    });

    if (!hasLayers) return;
    map.setLayoutProperty('rail', 'visibility', isRail() ? 'visible' : 'none');
    map.getSource<GeoJSONSource>('routes')?.setData(lineFeatures(legRoutes, selectedId));
    // Names fade in again each time they are given to the map.
    const stations = mapStations(legRoutes, selectedId);
    if (drawnStations === JSON.stringify(stations)) return;
    drawnStations = JSON.stringify(stations);
    map.getSource<GeoJSONSource>('calls')?.setData(stationFeatures(stations));
  }

  function legsInView(): LegRoute[] {
    const chosen = legRoutes.filter(({ leg }) => leg.id === legInView);
    return chosen.length > 0 ? chosen : legRoutes;
  }

  function fitView() {
    isFitted = hasSize() && areSettled(legsInView());
    if (!hasSize()) return;
    map.fitBounds(boundsOf(legsInView()), FIT);
  }

  map.on('style.load', () => {
    addLayers(map, container);
    hasLayers = true;
    draw();
  });
  map.on('movestart', (event) => {
    if (event.originalEvent) isFitted = true;
  });
  // The page is shown again.
  map.on('resize', () => {
    if (!isFitted && areSettled(legsInView())) fitView();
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
    show(next: MapContent) {
      // Markers are numbered within their leg. One being dragged must not move a via point of another leg.
      if (next.selectedId !== selectedId) {
        removeMarkers(0);
        draggedMarker = null;
      }
      ({ legRoutes, selectedId, isLocked } = next);
      applyZoom();
      draw();
      if (!isFitted && areSettled(legsInView())) fitView();
    },
    /** Moves to a leg the user has chosen or to the whole journey, wherever the map is. */
    goTo(legId: string | null) {
      legInView = legId;
      fitView();
    },
    centre: (): LngLat => map.getCenter().wrap().toArray(),
    remove: () => map.remove(),
  };
}

const areSettled = (legRoutes: LegRoute[]) => legRoutes.every(({ status }) => status.kind !== 'finding');

function addLayers(map: MapLibreMap, container: HTMLElement) {
  const styles = getComputedStyle(container);
  const token = (name: string) => styles.getPropertyValue(`--cds-${name}`).trim();
  const firstLabel = map.getStyle().layers.find(({ type }) => type === 'symbol')?.id;

  // The style itself shows railways from zoom 13 only. The tiles have them from zoom 8.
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
  map.addSource('routes', { type: 'geojson', data: lineFeatures([], '') });
  // The selected leg last, so above the others. They are thinner and grey, but as opaque: a pale line is an outdated one.
  for (const isSelected of [false, true]) {
    for (const isIndicative of [false, true]) {
      map.addLayer(
        {
          id: `${isSelected ? 'selected' : 'other'}-${isIndicative ? 'dashed' : 'solid'}`,
          type: 'line',
          source: 'routes',
          filter: ['all', ['==', ['get', 'isSelected'], isSelected], ['==', ['get', 'isIndicative'], isIndicative]],
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': token(isSelected ? 'interactive' : 'icon-secondary'),
            'line-width': isSelected ? 4 : 2.5,
            'line-opacity': ['case', ['get', 'isOutdated'], 0.4, 1],
            // In widths of the line. Its round ends make each dash one width longer.
            ...(isIndicative && { 'line-dasharray': [1.5, 2.5] }),
          },
        },
        firstLabel,
      );
    }
  }
  map.addSource('calls', { type: 'geojson', data: stationFeatures([]) });
  map.addLayer({
    id: 'calls',
    type: 'circle',
    source: 'calls',
    // The first stations of the list above the others.
    layout: { 'circle-sort-key': ['-', ['get', 'priority']] },
    paint: {
      'circle-radius': ['case', ['get', 'isOnSelected'], 5, 3.5],
      'circle-color': token('background'),
      'circle-stroke-color': ['case', ['get', 'isOnSelected'], token('text-primary'), token('icon-secondary')],
      'circle-stroke-width': 2,
    },
  });
  // Where names are too close to each other, the last layer comes first, and in it the lowest priority.
  for (const isOnSelected of [false, true]) {
    map.addLayer({
      id: isOnSelected ? 'selected-names' : 'other-names',
      type: 'symbol',
      source: 'calls',
      filter: ['==', ['get', 'isOnSelected'], isOnSelected],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Bold'],
        'text-size': isOnSelected ? 14 : 12,
        // The other lines are thin: names above or below hide less of a short crossing to the west or the east.
        'text-variable-anchor': isOnSelected ? ['left', 'right', 'top', 'bottom'] : ['top', 'bottom', 'left', 'right'],
        'text-radial-offset': 0.8,
        'text-justify': 'auto',
        'symbol-sort-key': ['get', 'priority'],
      },
      paint: {
        'text-color': token(isOnSelected ? 'text-primary' : 'text-secondary'),
        'text-halo-color': token('background'),
        'text-halo-width': 2,
      },
    });
  }
}

/** Around the lines, or around the stations of the legs that have none. */
function boundsOf(legRoutes: LegRoute[]): LngLatBounds {
  return legRoutes
    .flatMap(({ leg, route }) => route.path?.line ?? leg.calls.map(({ station }) => station.position))
    .reduce((bounds, point) => bounds.extend(point), new LngLatBounds());
}

/** One line for each leg. Nothing joins two legs: how the traveller got across is not known. */
function lineFeatures(legRoutes: LegRoute[], selectedId: string): GeoJSONData {
  return {
    type: 'FeatureCollection',
    features: legRoutes.map(({ leg, route, status }) => ({
      type: 'Feature',
      properties: {
        isSelected: leg.id === selectedId,
        isIndicative: route.path?.isIndicative ?? false,
        isOutdated: status.kind !== 'found',
      },
      geometry: { type: 'LineString', coordinates: route.path?.line ?? [] },
    })),
  };
}

function stationFeatures(stations: MapStation[]): GeoJSONData {
  return {
    type: 'FeatureCollection',
    features: stations.map(({ station, isOnSelected, priority }) => ({
      type: 'Feature',
      properties: { name: station.name, isOnSelected, priority },
      geometry: { type: 'Point', coordinates: station.position },
    })),
  };
}
