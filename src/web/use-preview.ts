import { type RefObject, useEffect, useEffectEvent, useRef, useState } from 'react';
import { FPS, frameCountOf, type VideoProject } from '../scene/project.ts';
import type { Scene } from '../scene/scene.ts';
import { newestOnly } from './newest-only.ts';
import { useHeld } from './use-held.ts';

export type Preview = ReturnType<typeof usePreview>;

/**
 * Shows the video on a canvas. The scene only draws the frames it is given: the clock is here. While the canvas is hidden,
 * nothing plays and no new project is loaded.
 */
export function usePreview(canvas: RefObject<HTMLCanvasElement | null>, newestProject: VideoProject, isShown: boolean) {
  const project = useHeld(newestProject, !isShown);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const lastFrame = frameCountOf(project ?? newestProject) - 1;
  // From 0 to 1, so that another length still shows the same moment. The end shows the whole route.
  const [position, setPosition] = useState(1);
  const frame = Math.round(position * lastFrame);
  const setFrame = (next: number) => setPosition(next / lastFrame);
  const [isPlaying, setIsPlaying] = useState(false);
  if (isPlaying && !isShown) setIsPlaying(false);
  const drawFrame = useRef<(frame: number) => void>(undefined);
  const presentFrame = useEffectEvent(() => frame);

  // A new project replaces the scene. The canvas keeps the last picture until the new scene draws over it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt means "load the scene again"
  useEffect(() => {
    if (!project) return;
    const shown = project;
    let isCurrent = true;
    let scene: Scene | undefined;

    function fail(error: unknown) {
      if (!isCurrent) return;
      // The page only says to check the connection, which is not always the reason.
      console.error(error);
      setIsPlaying(false);
      setStatus('failed');
    }

    async function open() {
      const { createScene } = await import('../scene/scene.ts');
      if (!isCurrent || !canvas.current) return;
      const created = await createScene(canvas.current, shown);
      if (!isCurrent) return created.remove();
      scene = created;
      const draw = newestOnly((wanted) => created.draw(wanted));
      drawFrame.current = (wanted) => {
        draw(wanted).catch(fail);
      };
      await draw(presentFrame());
      if (isCurrent) setStatus('ready');
    }

    open().catch(fail);
    return () => {
      isCurrent = false;
      drawFrame.current = undefined;
      scene?.remove();
    };
  }, [canvas, project, attempt]);

  useEffect(() => {
    drawFrame.current?.(frame);
  }, [frame]);

  // Follows the clock rather than counting frames, so that slow drawing skips frames instead of slowing the video.
  useEffect(() => {
    if (!isPlaying) return;
    const firstFrame = presentFrame();
    const start = performance.now();
    let request = requestAnimationFrame(function tick() {
      const elapsed = Math.max(0, performance.now() - start) / 1000;
      const next = Math.min(lastFrame, firstFrame + Math.floor(elapsed * FPS));
      setPosition(next / lastFrame);
      if (next === lastFrame) setIsPlaying(false);
      else request = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(request);
  }, [isPlaying, lastFrame]);

  return {
    status,
    frame,
    lastFrame,
    isPlaying,
    play() {
      if (frame === lastFrame) setFrame(0);
      setIsPlaying(true);
    },
    pause: () => setIsPlaying(false),
    seek: setFrame,
    retry() {
      setStatus('loading');
      setAttempt((count) => count + 1);
    },
  };
}
