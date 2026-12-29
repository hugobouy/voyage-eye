import { viewAt } from '../../src/scene/camera.ts';
import { ease, lerp } from '../../src/scene/easing.ts';
import { fontOf, loadFonts } from '../../src/scene/fonts.ts';
import { lookOf } from '../../src/scene/looks.ts';
import { type Point, SCENE_HEIGHT, SCENE_WIDTH, toScreen } from '../../src/scene/mercator.ts';
import { FPS, frameCountOf, type VideoProject } from '../../src/scene/project.ts';
import { createScene, type Scene } from '../../src/scene/scene.ts';
import { CREDIT } from '../../src/scene/texts.ts';
import { createTrip, momentAt, type Trip } from '../../src/scene/trip.ts';
import {
  type AppPictures,
  appFocus,
  openingFocus,
  POPPY,
  paintApp,
  paintCaption,
  paintEnd,
  paintOpening,
} from './brand.ts';
import { type JourneyId, type Journeys, projectOf } from './journeys.ts';
import { type Film, REVEAL, type Shot } from './storyboard.ts';

export interface Material {
  journeys: Journeys;
  app: AppPictures;
  logo: HTMLImageElement;
}

/** A journey of the film: the scene of the app, on a canvas of its own. */
interface Stage {
  canvas: HTMLCanvasElement;
  scene: Promise<Scene>;
  project: VideoProject;
  trip: Trip;
}

/** The edge of a shot that grows over another, so that two maps that look alike are told apart. */
const EDGE = 10;

/** Draws the film on a 16:9 canvas of any size, as the app does. A frame depends only on its time. */
export async function createFilm(canvas: HTMLCanvasElement, film: Film, { journeys, app, logo }: Material) {
  const context = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
  const scale = canvas.width / SCENE_WIDTH;
  await loadFonts();

  const stages = new Map<JourneyId, Stage>();
  function stageOf(id: JourneyId): Stage {
    const existing = stages.get(id);
    if (existing) return existing;
    const project = projectOf(id, journeys);
    const own = document.createElement('canvas');
    own.width = canvas.width;
    own.height = canvas.height;
    const trip = createTrip(
      project.legs.map(({ path }) => path),
      project.length,
    );
    const stage = { canvas: own, scene: createScene(own, project), project, trip };
    stages.set(id, stage);
    return stage;
  }

  const frameOf = ({ project }: Stage, from: number, time: number) =>
    Math.min(Math.round((from + time) * FPS), frameCountOf(project) - 1);

  /** What the eye follows at this moment: the next shot grows from there. */
  function focusOf(shot: Shot, time: number): Point {
    if (shot.kind === 'opening') return openingFocus(time);
    if (shot.kind === 'app') return appFocus(time, app);
    if (shot.kind !== 'journey') return { x: SCENE_WIDTH / 2, y: SCENE_HEIGHT / 2 };
    const stage = stageOf(shot.journey);
    const frame = frameOf(stage, shot.from, time);
    return toScreen(viewAt(stage.trip, frame), momentAt(stage.trip, frame).position);
  }

  async function paintShot(shot: Shot, time: number) {
    if (shot.kind === 'journey') {
      const stage = stageOf(shot.journey);
      await (await stage.scene).draw(frameOf(stage, shot.from, time));
      context.drawImage(stage.canvas, 0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    } else if (shot.kind === 'opening') paintOpening(context, time);
    else if (shot.kind === 'app') paintApp(context, time, app);
    else paintEnd(context, time, logo);
  }

  /**
   * The credit of the map is in the video of each journey. While a journey appears or disappears it would be hidden with a part of
   * its map still in sight, so it is written over both.
   */
  function paintCredit(shot: Shot, since: number, previous: Shot | undefined) {
    const isLeaving = previous?.kind === 'journey' && shot.kind !== 'journey';
    const isArriving = previous && previous.kind !== 'journey' && shot.kind === 'journey';
    const journey = isLeaving ? previous : isArriving && shot.kind === 'journey' ? shot : undefined;
    if (journey?.kind !== 'journey') return;
    context.globalAlpha = isLeaving ? 1 - ease(since, REVEAL, REVEAL + 0.3) : since < REVEAL ? ease(since, 0, 0.15) : 0;
    context.font = fontOf({ size: 24, weight: 400 });
    context.fillStyle = lookOf(projectOf(journey.journey, journeys)).softText;
    context.fillText(CREDIT, 110, 976);
    context.globalAlpha = 1;
  }

  const edgeOf = (shot: Shot) => (shot.kind === 'journey' ? lookOf(projectOf(shot.journey, journeys)).route : POPPY);

  return {
    async draw(time: number) {
      const index = film.shots.findLastIndex(({ start }) => time >= start);
      const shot = film.shots[index] as Shot;
      const previous = film.shots[index - 1];
      const since = time - shot.start;
      const isGrowing = previous !== undefined && since < REVEAL;
      const needed = new Set([shot, isGrowing ? previous : undefined, film.shots[index + 1]].map(journeyOf));
      for (const [id, { scene }] of stages) {
        if (needed.has(id)) continue;
        // Each map takes memory of the graphics card.
        stages.delete(id);
        (await scene).remove();
      }

      context.setTransform(scale, 0, 0, scale, 0, 0);
      if (isGrowing) {
        await paintShot(previous, time - previous.start);
        const { x, y } = focusOf(previous, time - previous.start);
        const farthest = Math.hypot(Math.max(x, SCENE_WIDTH - x), Math.max(y, SCENE_HEIGHT - y)) + EDGE;
        const radius = lerp(0, farthest, ease(since, 0, REVEAL));
        const circle = new Path2D();
        circle.arc(x, y, radius, 0, 2 * Math.PI);
        context.save();
        context.clip(circle);
        await paintShot(shot, since);
        context.restore();
        context.lineWidth = Math.min(EDGE, radius);
        context.strokeStyle = edgeOf(shot);
        context.stroke(circle);
      } else {
        await paintShot(shot, since);
      }
      paintCredit(shot, since, previous);
      for (const caption of film.captions) paintCaption(context, caption, time);
    },
    async remove() {
      for (const { scene } of stages.values()) (await scene).remove();
      stages.clear();
    },
  };
}

const journeyOf = (shot: Shot | undefined): JourneyId | undefined =>
  shot?.kind === 'journey' ? shot.journey : undefined;
