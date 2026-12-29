import { type ErrorEvent, Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { layersAbove, mapStyle, SOURCE } from './base-map-style.ts';
import type { Town } from './labels.ts';
import type { Grounds, Look } from './looks.ts';
import { SCENE_HEIGHT, SCENE_WIDTH, toLngLat, toWorld, type View } from './mercator.ts';

// Vite moves MapLibre's files, so MapLibre cannot find its worker by itself.
setWorkerUrl(workerUrl);

const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

const TIME_LIMIT = 30_000;
/** Tiles that failed are asked for again, this many times for one frame. */
const MAX_RETRIES = 4;
const RETRY_DELAY = 500;
/** Milliseconds between two drawings while tiles are on their way, unless one arrives. */
const PAUSE = 50;

type TileId = { x: number; y: number; z: number };

export type BaseMap = Awaited<ReturnType<typeof createBaseMap>>;

/**
 * The map under the drawing. `width` is in real pixels: the same picture is drawn finer or coarser. Each time it is drawn,
 * `onGround` can copy it from the canvas when only this ground is there.
 */
export async function createBaseMap(
  firstView: View,
  width: number,
  look: Look,
  onGround: (name: keyof Grounds, canvas: HTMLCanvasElement) => void,
) {
  // MapLibre needs an element with a size. This one stays off screen, and is fixed so that it never makes the page taller.
  const container = document.createElement('div');
  container.style.cssText = `position: fixed; top: 0; left: -10000px; width: ${SCENE_WIDTH}px; height: ${SCENE_HEIGHT}px`;
  container.ariaHidden = 'true';
  document.body.append(container);
  const map = new MapLibreMap({
    container,
    style: STYLE_URL,
    transformStyle: (_, style) => mapStyle(style, look),
    ...cameraOf(firstView),
    pixelRatio: width / SCENE_WIDTH,
    interactive: false,
    attributionControl: false,
    fadeDuration: 0,
    canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
  });

  const gl = map.getCanvas().getContext('webgl2');
  const pixel = new Uint8Array(4);

  let isRemoved = false;
  let fatalError: string | undefined;
  const failedTiles: TileId[] = [];
  map.on('error', (event: ErrorEvent & { tile?: { tileID: { canonical: TileId } } }) => {
    if (event.tile) failedTiles.push(event.tile.tileID.canonical);
    else fatalError = event.error.message;
  });

  function remove() {
    if (isRemoved) return;
    isRemoved = true;
    map.remove();
    container.remove();
  }

  /** Redraws until every tile of the view is there. MapLibre counts a failed tile as loaded, and leaves a hole. */
  async function complete() {
    const start = performance.now();
    let retries = 0;
    let retryAt = 0;
    while (true) {
      if (isRemoved) throw new Error('The scene was removed');
      if (fatalError) throw new Error(`The map could not be loaded: ${fatalError}`);
      map.redraw();
      if (failedTiles.length > 0) {
        if (retries === MAX_RETRIES) throw new Error('Part of the map could not be loaded');
        if (performance.now() >= retryAt) {
          retries++;
          retryAt = performance.now() + RETRY_DELAY;
          map.refreshTiles(SOURCE, failedTiles.splice(0));
        }
      } else if (map.loaded()) {
        return;
      }
      if (performance.now() - start > TIME_LIMIT) throw new Error('The map did not load within 30 seconds');
      // Reading a pixel waits until the graphics card has drawn. Without it, hundreds of drawings pile up while a tile
      // arrives, and without a graphics card they take minutes.
      gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (failedTiles.length === 0 && !map.areTilesLoaded()) await tileOrPause();
      else await yieldToBrowser();
    }
  }

  /**
   * Without a graphics card, the processor draws. Drawing without pause then leaves it no time to receive the tiles: on a machine
   * with two cores, they had not arrived after 30 seconds, instead of 3. A hidden tab makes the timer slow, but not the tiles.
   */
  const tileOrPause = () =>
    new Promise<void>((resolve) => {
      const events = ['data', 'error'] as const;
      const timer = setTimeout(done, PAUSE);
      function done() {
        clearTimeout(timer);
        for (const event of events) map.off(event, done);
        resolve();
      }
      for (const event of events) map.on(event, done);
    });

  try {
    await complete();
    const above = layersAbove(map.getStyle().layers);
    for (const name of ['plain', 'withCities'] as const) {
      const copy = {
        id: `copy-${name}`,
        type: 'custom',
        // Makes MapLibre draw what is above this layer after it. It draws opaque layers first otherwise.
        renderingMode: '3d',
        render: () => {
          // Not while tiles are missing: a copy costs time.
          if (map.areTilesLoaded()) onGround(name, map.getCanvas());
        },
      } as const;
      map.addLayer(copy, above[name]);
    }
  } catch (error) {
    remove();
    throw error;
  }

  return {
    canvas: map.getCanvas(),
    async show(view: View) {
      // MapLibre must not be asked to move a map that is gone.
      if (isRemoved) throw new Error('The scene was removed');
      map.jumpTo(cameraOf(view));
      await complete();
    },
    /** Towns of the current view. */
    towns(): Town[] {
      return map.querySourceFeatures(SOURCE, { sourceLayer: 'place' }).flatMap(({ properties, geometry }) => {
        const { class: kind, rank, name } = properties;
        if (geometry.type !== 'Point' || !name || (kind !== 'city' && kind !== 'town')) return [];
        const [lng, lat] = geometry.coordinates as [number, number];
        return {
          name: properties['name:en'] ?? name,
          localName: name,
          position: toWorld([lng, lat]),
          isCity: kind === 'city',
          rank: rank ?? Infinity,
        };
      });
    },
    remove,
  };
}

const cameraOf = ({ centre, zoom }: View) => ({ center: toLngLat(centre), zoom });

/** Lets tiles arrive. Unlike a timer, it is not slowed down in a hidden tab. */
const yieldToBrowser = () =>
  new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });
