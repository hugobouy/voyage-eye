import { type LngLatLike, Map as MapLibreMap, setNow, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';

// Vite moves MapLibre's files, so MapLibre cannot find its worker by itself.
setWorkerUrl(workerUrl);

export const WIDTH = 3840;
export const HEIGHT = 2160;
export const FPS = 60;
const PIXEL_RATIO = 2;
const SETTLING_REDRAWS = 2;

// Rough hand-written line, enough to move the camera over varied map content.
const route: [number, number][] = [
  [2.3205, 48.8412],
  [2.2615, 48.726],
  [1.14, 48.08],
  [0.192, 47.995],
  [-0.5568, 47.4646],
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

function pointAt(progress: number): [number, number] {
  const position = progress * (route.length - 1);
  const index = Math.min(Math.floor(position), route.length - 2);
  const a = route[index] as [number, number];
  const b = route[index + 1] as [number, number];
  return [lerp(a[0], b[0], position - index), lerp(a[1], b[1], position - index)];
}

const yieldToBrowser = () =>
  new Promise<void>((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(null);
  });

export interface FrameTimes {
  map: number;
  /** Waiting for tiles, then the settling redraws. */
  settle: number;
  overlay: number;
}

export async function createScene(canvas: HTMLCanvasElement | OffscreenCanvas) {
  const context = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D | null;
  if (!context) throw new Error('No 2D canvas');
  // MapLibre needs an element with a size; this one stays off screen.
  const container = document.createElement('div');
  container.style.cssText = `position: absolute; left: -10000px; width: ${WIDTH / PIXEL_RATIO}px; height: ${HEIGHT / PIXEL_RATIO}px`;
  document.body.append(container);
  const map = new MapLibreMap({
    container,
    style: 'https://tiles.openfreemap.org/styles/positron',
    center: route[0] as LngLatLike,
    zoom: 9,
    pixelRatio: PIXEL_RATIO,
    interactive: false,
    attributionControl: false,
    fadeDuration: 0,
    canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
  });
  let mapError: string | undefined;
  map.on('error', (event) => {
    mapError = event.error.message;
  });
  await map.once('load');
  const source = map.getCanvas();
  if (source.width !== WIDTH || source.height !== HEIGHT) {
    throw new Error(`Map is ${source.width}×${source.height}, not ${WIDTH}×${HEIGHT}`);
  }

  // MapLibre fades images with time. Give it our own clock, which jumps ahead so that every fade is over.
  let clock = 0;
  function redraw() {
    clock += 1000;
    setNow(clock);
    map.redraw();
  }

  /** Draws one frame. The result must depend on the arguments only. */
  async function draw(frame: number, frameCount: number): Promise<FrameTimes> {
    const progress = ease(frame / (frameCount - 1));
    const start = performance.now();
    map.jumpTo({ center: pointAt(progress), zoom: 11 - 2.5 * Math.sin(Math.PI * progress) });
    redraw();
    const drawn = performance.now();
    while (!map.loaded()) {
      if (mapError) throw new Error(mapError);
      if (performance.now() - drawn > 30_000) throw new Error(`Frame ${frame}: tiles did not load in 30 s`);
      await yieldToBrowser();
      redraw();
    }
    // Labels depend on the previous redraws. Two more make the frame independent of what was drawn before;
    // with one, some frames still differ.
    for (let i = 0; i < SETTLING_REDRAWS; i++) redraw();
    const loaded = performance.now();

    context?.drawImage(source, 0, 0);
    drawOverlay(progress);
    return { map: drawn - start, settle: loaded - drawn, overlay: performance.now() - loaded };
  }

  function drawOverlay(progress: number) {
    if (!context) return;
    const pixel = (point: [number, number]) => {
      const { x, y } = map.project(point);
      return [x * PIXEL_RATIO, y * PIXEL_RATIO] as const;
    };
    context.beginPath();
    const steps = 400;
    for (let i = 0; i <= steps; i++) context.lineTo(...pixel(pointAt((progress * i) / steps)));
    context.lineWidth = 16;
    context.lineJoin = context.lineCap = 'round';
    context.strokeStyle = '#d1344b';
    context.stroke();
    context.beginPath();
    context.arc(...pixel(pointAt(progress)), 28, 0, 2 * Math.PI);
    context.fillStyle = '#ffffff';
    context.fill();
    context.stroke();
    context.fillStyle = '#1c1c1c';
    context.font = '600 96px sans-serif';
    context.fillText('Paris – Angers', 200, 260);
    context.font = '36px sans-serif';
    context.fillText('OpenFreeMap © OpenMapTiles, data from OpenStreetMap', 200, HEIGHT - 160);
  }

  return { draw, remove: () => map.remove() };
}
