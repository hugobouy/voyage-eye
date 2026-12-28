import {
  type GeoJSONSource,
  LngLatBounds,
  Map as MapLibreMap,
  type MapMouseEvent,
  Marker,
  NavigationControl,
  type StyleSpecification,
  setWorkerUrl,
} from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { LngLat } from '../core/journey.ts';
import { SOURCE } from '../scene/base-map-style.ts';
import { type LookChoice, routeMapLookOf } from '../scene/looks.ts';
import type { LegRoute } from './leg-routes.ts';
import { type MapStation, mapStations } from './map-stations.ts';
import { type GeoJSONData, routeMapStyle } from './route-map-style.ts';

// The map itself, without React. Load it with import(): MapLibre is large, and the first page does not need it.

// Vite moves MapLibre's files, so MapLibre cannot find its worker by itself.
setWorkerUrl(workerUrl);

const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
/** Pixels at each side, for what floats over the map, and for the names on the right of the stations. */
const ROOM = { top: 88, right: 200, bottom: 96, left: 72 };
const SMALL_ROOM = { top: 56, right: 72, bottom: 88, left: 40 };
/** A map with less than this in one direction is small. */
const SMALL = 480;

/** Tracks are looked for within 500 m. Further out, that is less than 5 pixels: nobody can aim that well. */
const MIN_EDIT_ZOOM = 9;
/** Where a click zooms to when the map is further out. */
const CLICK_ZOOM = 10;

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
  look: LookChoice;
  onAdd: (position: LngLat) => void;
  onMove: (index: number, position: LngLat) => void;
  /** Whether the map is close enough to place via points. */
  onZoom: (canEdit: boolean) => void;
  onLoad: () => void;
  onFail: () => void;
}

export type RouteMapHandle = ReturnType<typeof createRouteMap>;

export function createRouteMap({ container, content, look, onAdd, onMove, onZoom, onLoad, onFail }: Options) {
  let { legRoutes, selectedId, isLocked } = content;
  /** As OpenFreeMap sends it, once it is there. */
  let baseStyle: StyleSpecification | undefined;
  /** The leg to look at, or the whole journey. */
  let legInView: string | null = null;
  const viewOptions = () => ({ padding: roomIn(container.clientWidth, container.clientHeight), maxZoom: 14 });
  // Not while the page is hidden behind another one: MapLibre then takes a size of its own.
  const hasSize = () => container.clientWidth > 0;
  // The view is fitted again once the lines are found, and when the map gets another size, unless the user has already
  // moved the map.
  let hasMoved = false;
  let isFitted = hasSize() && areSettled(legRoutes);

  const map = new MapLibreMap({
    container,
    style: STYLE_URL,
    transformStyle: (_, style) => {
      baseStyle = style;
      return routeMapStyle(style, routeMapLookOf(look), {
        lines: lineFeatures(legRoutes, selectedId),
        stations: stationFeatures(mapStations(legRoutes, selectedId)),
        hasRailways: isRail(),
      });
    },
    bounds: boundsOf(legRoutes),
    fitBoundsOptions: viewOptions(),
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

  function fitView(options = {}) {
    hasMoved = false;
    isFitted = hasSize() && areSettled(legsInView());
    if (!hasSize()) return;
    map.fitBounds(boundsOf(legsInView()), { ...viewOptions(), ...options });
  }

  // Also after a change of look.
  map.on('style.load', () => {
    hasLayers = true;
    draw();
  });
  map.on('movestart', (event) => {
    if (event.originalEvent) hasMoved = true;
  });
  // Also when the page is shown again. At once, because the size can go on changing.
  map.on('resize', () => {
    if (!hasMoved && areSettled(legsInView())) fitView({ animate: false });
  });
  map.on('zoom', applyZoom);
  map.on('click', handleClick);
  // Until the first tile is there, the map is a blank box. After it, a missing tile is only a gap.
  map.on('sourcedata', (event) => {
    if (hasTiles || event.sourceId !== SOURCE || !event.tile) return;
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
      if (!isFitted && !hasMoved && areSettled(legsInView())) fitView();
    },
    /** Moves to a leg the user has chosen or to the whole journey, wherever the map is. */
    goTo(legId: string | null) {
      legInView = legId;
      fitView();
    },
    /** Only the colours change: MapLibre compares the two styles, and keeps the view and what is drawn. */
    setLook(next: LookChoice) {
      look = next;
      if (baseStyle) map.setStyle(baseStyle);
    },
    centre: (): LngLat => map.getCenter().wrap().toArray(),
    remove: () => map.remove(),
  };
}

/** The padding of the view. A route must keep a part of a very small map. */
function roomIn(width: number, height: number): typeof ROOM {
  const { top, right, bottom, left } = Math.min(width, height) < SMALL ? SMALL_ROOM : ROOM;
  const across = Math.min(1, (0.6 * width) / (left + right));
  const down = Math.min(1, (0.6 * height) / (top + bottom));
  return { top: top * down, right: right * across, bottom: bottom * down, left: left * across };
}

const areSettled = (legRoutes: LegRoute[]) => legRoutes.every(({ status }) => status.kind !== 'finding');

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
