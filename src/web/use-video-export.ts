import { useEffect, useRef, useState } from 'react';
import { FPS, frameCountOf, HEIGHT, type VideoProject, WIDTH } from '../scene/project.ts';
import type { Scene } from '../scene/scene.ts';
import { videoFileName } from './video-text.ts';

export type ExportState =
  | { status: 'idle' }
  /** This browser cannot make such a video. */
  | { status: 'unsupported' }
  | { status: 'working'; percent: number }
  | { status: 'cancelled' }
  | { status: 'done'; fileName: string }
  | { status: 'failed'; cause: 'map' | 'other' };

/** Leaving the page cancels the export. */
export function useVideoExport() {
  const [state, setState] = useState<ExportState>({ status: 'idle' });
  const running = useRef<AbortController>(undefined);

  useEffect(() => {
    let isCurrent = true;
    import('../export/export-video.ts')
      .then(({ canExportVideo }) => canExportVideo({ width: WIDTH, height: HEIGHT, fps: FPS }))
      .then((isSupported) => isCurrent && !isSupported && setState({ status: 'unsupported' }))
      // The export itself will meet the same problem, and say so.
      .catch(() => {});
    return () => {
      isCurrent = false;
      running.current?.abort();
    };
  }, []);

  async function start(project: VideoProject) {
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
      const [{ createScene }, { exportVideo }] = await Promise.all([
        import('../scene/scene.ts'),
        import('../export/export-video.ts'),
      ]);
      signal.throwIfAborted();

      const canvas = document.createElement('canvas');
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      cause = 'map';
      const created = await createScene(canvas, project);
      scene = created;
      cause = 'other';

      const frameCount = frameCountOf(project);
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
        frameCount,
        fps: FPS,
        onProgress: (done) => show({ status: 'working', percent: Math.floor((100 * done) / frameCount) }),
        signal,
      });
      const fileName = videoFileName(project);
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

function download(file: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  // Not at once: the browser may not have started to read the file.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
