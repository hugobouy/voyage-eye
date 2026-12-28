import { createBaseMap } from './base-map.ts';
import { finalView, viewAt } from './camera.ts';
import { createMeasure, loadFonts } from './fonts.ts';
import { type Grounds, lookOf } from './looks.ts';
import { SCENE_HEIGHT, SCENE_WIDTH } from './mercator.ts';
import { createPainter } from './painter.ts';
import type { VideoProject } from './project.ts';
import { createTrip } from './trip.ts';

export interface Scene {
  /**
   * Draws one frame, and resolves once it is complete. The result depends only on the project and the frame. Calls
   * made before the previous one is complete wait for their turn. Rejects when the map cannot be loaded, after
   * 30 seconds at most; later calls try again.
   */
  draw(frame: number): Promise<void>;
  /** Frames still waiting are rejected. */
  remove(): void;
}

/**
 * Draws on a 16:9 canvas of any size: the preview is the exported video, only smaller. The size must not change
 * afterwards. Rejects when the map cannot be loaded.
 */
export async function createScene(canvas: HTMLCanvasElement, project: VideoProject): Promise<Scene> {
  const scale = canvas.width / SCENE_WIDTH;
  if (Math.abs(canvas.height - scale * SCENE_HEIGHT) > 1) throw new RangeError('The canvas must be 16:9');
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('No 2D canvas');

  await loadFonts();
  const trip = createTrip(
    project.legs.map(({ path }) => path),
    project.length,
  );
  // The names are chosen in the final view, so the map starts there.
  const lastView = finalView(trip);
  /** Of the frame being drawn. */
  const grounds: Partial<Grounds> = {};
  const map = await createBaseMap(lastView, canvas.width, lookOf(project), (name, picture) => {
    grounds[name] = patternOf(context, picture);
  });

  let paint: ReturnType<typeof createPainter>;
  try {
    paint = createPainter(project, trip, lastView, map.towns(), createMeasure());
  } catch (error) {
    map.remove();
    throw error;
  }

  async function drawNow(frame: number) {
    const view = viewAt(trip, frame);
    await map.show(view);
    context?.setTransform(1, 0, 0, 1, 0, 0);
    context?.drawImage(map.canvas, 0, 0, canvas.width, canvas.height);
    context?.setTransform(scale, 0, 0, scale, 0, 0);
    const { plain, withCities } = grounds;
    if (!plain || !withCities) throw new Error('The map gave no ground for the texts');
    if (context) paint(context, frame, view, { plain, withCities });
  }

  let previous: Promise<unknown> = Promise.resolve();
  return {
    draw(frame) {
      const drawing = previous.then(() => drawNow(frame));
      previous = drawing.catch(() => {});
      return drawing;
    },
    remove: map.remove,
  };
}

/** A picture of the whole scene as a colour to draw with: each pixel gets that of the picture at the same place. */
function patternOf(context: CanvasRenderingContext2D, picture: HTMLCanvasElement): CanvasPattern {
  // It keeps a copy, so the picture can change afterwards.
  const pattern = context.createPattern(picture, 'no-repeat') as CanvasPattern;
  pattern.setTransform(new DOMMatrix().scale(SCENE_WIDTH / picture.width, SCENE_HEIGHT / picture.height));
  return pattern;
}
