import {
  ALL_FORMATS,
  BufferTarget,
  CanvasSink,
  CanvasSource,
  EncodedPacketSink,
  Input,
  Mp4OutputFormat,
  Output,
  UrlSource,
} from 'mediabunny';
import logoUrl from '../../docs/brand/logo.svg?url';
import { exportVideo } from '../../src/export/export-video.ts';
import { creditsOf } from './credits.ts';
import { createFilm, type Material } from './film.ts';
import type { AppPicture } from './journeys.ts';
import { CLIP, type Film, TEASER } from './storyboard.ts';
import { animatedWebp } from './webp.ts';

// What render.ts can ask this page to do. Files are read from and saved to exports/teaser, by vite.config.ts.

const canvas = document.querySelector('canvas') as HTMLCanvasElement;

async function read(name: string): Promise<Response> {
  const response = await fetch(`/files/${name}`);
  if (!response.ok) throw new Error(`exports/teaser/${name} is missing. Run prepare.ts first`);
  return response;
}

async function save(name: string, file: Blob): Promise<string> {
  const saved = await fetch(`/files/${name}`, { method: 'PUT', body: file });
  if (!saved.ok) throw new Error(`Could not save ${name}: HTTP ${saved.status}`);
  return `${name}: ${(file.size / 1e6).toFixed(2)} MB`;
}

async function loadMaterial(): Promise<Material> {
  const picture = async (name: AppPicture) => createImageBitmap(await (await read(`app-${name}.png`)).blob());
  const logo = new Image();
  logo.src = logoUrl;
  const [journeys, clicks, form, trains, chosen] = await Promise.all([
    read('journeys.json').then((response) => response.json()),
    read('clicks.json').then((response) => response.json()),
    picture('form'),
    picture('trains'),
    picture('save'),
    logo.decode(),
  ]);
  return { journeys, app: { pictures: { form, trains, save: chosen }, clicks }, logo };
}

function resize(width: number) {
  canvas.width = width;
  canvas.height = (width * 9) / 16;
}

const framesOf = ({ start, end }: Film, fps: number) =>
  Array.from({ length: Math.round((end - start) * fps) }, (_, i) => i);

/** With the export of the app. Another number of bits per second needs an encoder of our own: the app always gives the most. */
async function video(name: string, width: number, fps: number, bitrate?: number): Promise<string> {
  resize(width);
  const film = await createFilm(canvas, TEASER, await loadMaterial());
  const draw = (frame: number) => film.draw(TEASER.start + frame / fps);
  const frames = framesOf(TEASER, fps);
  const file = bitrate
    ? await encode(draw, frames, fps, bitrate)
    : await exportVideo({ canvas, draw, frames, fps, onProgress: () => {}, signal: new AbortController().signal });
  await film.remove();
  return save(name, file);
}

async function encode(draw: (frame: number) => Promise<void>, frames: number[], fps: number, bitrate: number) {
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const source = new CanvasSource(canvas, {
    codec: 'avc',
    bitrate,
    keyFrameInterval: 4,
    latencyMode: 'quality',
    hardwareAcceleration: 'prefer-hardware',
  });
  output.addVideoTrack(source, { frameRate: fps });
  await output.start();
  for (const frame of frames) {
    await draw(frame);
    await source.add(frame / fps, 1 / fps);
  }
  await output.finalize();
  return new Blob([target.buffer as ArrayBuffer], { type: 'video/mp4' });
}

async function clip(name: string, width: number, fps: number, quality: number): Promise<string> {
  resize(width);
  const film = await createFilm(canvas, CLIP, await loadMaterial());
  const pictures: Blob[] = [];
  for (const frame of framesOf(CLIP, fps)) {
    await film.draw(CLIP.start + frame / fps);
    pictures.push(
      await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/webp', quality);
      }),
    );
  }
  await film.remove();
  return save(name, await animatedWebp(pictures, canvas.width, canvas.height, 1000 / fps));
}

const credits = async (name: string) =>
  save(name, new Blob([creditsOf(TEASER, (await loadMaterial()).journeys)], { type: 'text/plain' }));

/** Pictures of a finished video, read back from the file, each with its time. */
async function sheet(name: string, source: string, start: number, end: number, step: number, columns: number) {
  const track = await openVideo(source);
  const times: number[] = [];
  for (let index = 0; start + index * step < end - 1e-6; index++) times.push(start + index * step + 1e-4);
  const width = Math.floor(2880 / columns / 16) * 16;
  const height = (width * 9) / 16;
  canvas.width = columns * width;
  canvas.height = Math.ceil(times.length / columns) * height;
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  let index = 0;
  for await (const picture of new CanvasSink(track, { width, height, fit: 'fill' }).canvasesAtTimestamps(times)) {
    const [x, y] = [(index % columns) * width, Math.floor(index / columns) * height];
    if (picture) context.drawImage(picture.canvas, x, y);
    context.fillStyle = '#1c1a20';
    context.fillRect(x, y, 70, 24);
    context.fillStyle = '#ffffff';
    context.font = '16px sans-serif';
    context.fillText((times[index] as number).toFixed(2), x + 8, y + 18);
    index++;
  }
  const file = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  return save(name, file as Blob);
}

async function openVideo(name: string) {
  const track = await new Input({
    source: new UrlSource(`/files/${name}`),
    formats: ALL_FORMATS,
  }).getPrimaryVideoTrack();
  if (!track) throw new Error(`${name} has no video`);
  return track;
}

/** Reads the finished file instead of trusting what was asked of the encoder. */
async function inspect(name: string) {
  const track = await openVideo(name);
  let frames = 0;
  for await (const _ of new EncodedPacketSink(track).packets()) frames++;
  return {
    codec: await track.getCodecParameterString(),
    size: `${track.displayWidth}x${track.displayHeight}`,
    seconds: await track.computeDuration(),
    frames,
  };
}

const tasks = { video, clip, credits, sheet, inspect };
export type Tasks = typeof tasks;
Object.assign(window, { teaser: tasks });
