import { useEffect, useRef, useState } from 'react';
import type { VideoSize } from '../core/video.ts';
import type { VideoProject } from '../scene/project.ts';
import type { Scene } from '../scene/scene.ts';
import { createCanvas, download } from './export-file.ts';
import { exportFileName } from './video-text.ts';

export type StillImageState =
  { status: 'idle' | 'working' } | { status: 'done'; fileName: string } | { status: 'failed'; cause: 'map' | 'other' };

/** Saves one frame as a picture. After leaving the page, the step under way ends, and nothing is saved. */
export function useStillImage() {
  const [state, setState] = useState<StillImageState>({ status: 'idle' });
  const isGone = useRef(false);

  useEffect(() => {
    isGone.current = false;
    return () => {
      isGone.current = true;
    };
  }, []);

  async function save(project: VideoProject, frame: number, size: VideoSize) {
    setState({ status: 'working' });
    // Its own canvas: reading the pixels of the one of the video would slow the export and change its colours.
    const canvas = createCanvas(size);
    let scene: Scene | undefined;
    let cause: 'map' | 'other' = 'other';
    try {
      const { createScene } = await import('../scene/scene.ts');
      if (isGone.current) return;
      cause = 'map';
      scene = await createScene(canvas, project);
      if (isGone.current) return;
      await scene.draw(frame);
      if (isGone.current) return;
      cause = 'other';
      const file = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (isGone.current) return;
      if (!file) throw new Error('The browser gave no picture');
      const fileName = exportFileName(project, 'png');
      download(file, fileName);
      setState({ status: 'done', fileName });
    } catch (error) {
      if (isGone.current) return;
      console.error(error);
      setState({ status: 'failed', cause });
    } finally {
      scene?.remove();
      // Frees its memory now: 33 MB in 4K.
      canvas.width = canvas.height = 0;
    }
  }

  return { state, save };
}
