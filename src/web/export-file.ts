import { pixelsOf, type VideoSize } from '../core/video.ts';

/** Not on the page: the preview has a canvas of its own. */
export function createCanvas(size: VideoSize): HTMLCanvasElement {
  return Object.assign(document.createElement('canvas'), pixelsOf(size));
}

export function download(file: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  // Not at once: the browser may not have started to read the file.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
