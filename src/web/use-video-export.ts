import { useEffect, useRef, useState } from 'react';
import { framesFor, type VideoProject } from '../scene/project.ts';
import type { Scene } from '../scene/scene.ts';
import type { ExportChoice } from './export-choice.ts';
import { createCanvas, download } from './export-file.ts';
import { exportSupportOf } from './use-export-support.ts';
import { exportFileName } from './video-text.ts';

export type VideoExport = ReturnType<typeof useVideoExport>;

export type ExportState =
  | { status: 'idle' }
  | { status: 'working'; percent: number }
  | { status: 'cancelled' }
  | { status: 'done'; fileName: string }
  | { status: 'failed'; cause: 'map' | 'other' };

/** Leaving the journey cancels the export. */
export function useVideoExport() {
  const [state, setState] = useState<ExportState>({ status: 'idle' });
  const running = useRef<AbortController>(undefined);

  useEffect(() => {
    return () => running.current?.abort();
  }, []);

  async function start(project: VideoProject, { size, fps }: ExportChoice) {
    running.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    running.current = controller;
    // A cancelled export takes a moment to stop. It must not change what the page says by then.
    const show = (next: ExportState) => !signal.aborted && setState(next);
    show({ status: 'working', percent: 0 });

    let scene: Scene | undefined;
    let cause: 'map' | 'other' = 'other';
    try {
      // The button can be pressed before the browser has answered. The page then says what it cannot do.
      const { isSupported } = await exportSupportOf({ size, fps });
      signal.throwIfAborted();
      if (!isSupported) return show({ status: 'idle' });

      const [{ createScene }, { exportVideo }] = await Promise.all([
        import('../scene/scene.ts'),
        import('../export/export-video.ts'),
      ]);
      signal.throwIfAborted();

      const canvas = createCanvas(size);
      cause = 'map';
      const created = await createScene(canvas, project);
      scene = created;
      cause = 'other';

      const frames = framesFor(project, fps);
      const file = await exportVideo({
        canvas,
        async draw(frame) {
          try {
            await created.draw(frame);
          } catch (error) {
            cause = 'map';
            throw error;
          }
        },
        frames,
        fps,
        onProgress: (done) => show({ status: 'working', percent: Math.floor((100 * done) / frames.length) }),
        signal,
      });
      const fileName = exportFileName(project, 'mp4');
      download(file, fileName);
      show({ status: 'done', fileName });
    } catch (error) {
      if (signal.aborted) return;
      console.error(error);
      show({ status: 'failed', cause });
    } finally {
      scene?.remove();
    }
  }

  function cancel() {
    running.current?.abort();
    setState({ status: 'cancelled' });
  }

  return { state, start, cancel };
}
