import { MAX_VIDEO_NAME } from '../core/video.ts';
import { FPS, type VideoProject } from '../scene/project.ts';

// The texts of the video view, and the name of the exported file.

/** What is wrong with a name for the title, if anything. */
export function nameError(name: string): string | undefined {
  const length = name.trim().length;
  if (length === 0) return 'Enter a name.';
  return length > MAX_VIDEO_NAME ? `Use ${MAX_VIDEO_NAME} characters at most.` : undefined;
}

/** The time reached once this frame has been shown: "0:08" for the last frame of an 8-second clip. */
export function formatTime(frame: number): string {
  const seconds = Math.floor((frame + 1) / FPS);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function progressText(percent: number): string {
  if (percent === 0) return 'Loading the map…';
  return percent === 100 ? 'Finishing the file…' : `${percent}%`;
}

/** "2026-12-17-eurostar-paris-london-atlas.mp4". With several legs, without the operator. */
export function videoFileName(project: VideoProject): string {
  const { legs, from, to, look } = project;
  const first = legs.at(0)?.leg;
  const train = legs.length === 1 ? (first?.operator ?? first?.serviceName) : undefined;
  const parts = [first?.serviceDate, train, from, to, look].map((part) => toFileNamePart(part ?? ''));
  return `${parts.filter(Boolean).join('-')}.mp4`;
}

/** Only a to z, digits and hyphens, which are safe on every system. */
function toFileNamePart(text: string): string {
  return text
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .replaceAll('æ', 'ae')
    .replaceAll('ß', 'ss')
    .normalize('NFD')
    .replace(/\p{Mark}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
