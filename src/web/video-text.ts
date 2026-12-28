import type { StationRef } from '../core/journey.ts';
import { MAX_VIDEO_NAME, pixelsOf, type VideoName, type VideoSize } from '../core/video.ts';
import { FPS, type VideoProject } from '../scene/project.ts';
import type { ExportChoice } from './export-choice.ts';

// The texts of the tab Video, and the name of the exported file.

/** What is wrong with a name for the title, if anything. */
export function nameError(name: string): string | undefined {
  const length = name.trim().length;
  if (length === 0) return 'Enter a name.';
  return length > MAX_VIDEO_NAME ? `Use ${MAX_VIDEO_NAME} characters at most.` : undefined;
}

/**
 * The name to save for what is typed. None for the name of the station itself. An empty field means the same: it is how
 * to get that name back. A text that is too long changes nothing.
 */
export function changedName(
  text: string,
  station: StationRef | undefined,
  saved: VideoName | undefined,
): VideoName | undefined {
  const name = text.trim();
  if (name.length > MAX_VIDEO_NAME) return saved;
  return station && name && name !== station.name ? { name, stationId: station.id } : undefined;
}

/**
 * The time reached once this frame has been shown: "0:08" for the last frame of an 8-second clip. In whole seconds, except
 * at the end of a clip that lasts half a second more: "0:07.5".
 */
export function formatTime(frame: number, lastFrame: number): string {
  const exact = (frame + 1) / FPS;
  const seconds = frame === lastFrame ? exact : Math.floor(exact);
  return `${Math.floor(seconds / 60)}:${seconds % 60 < 10 ? '0' : ''}${seconds % 60}`;
}

export function progressText(percent: number): string {
  if (percent === 0) return 'Loading the map…';
  return percent === 100 ? 'Finishing the file…' : `${percent}%`;
}

/** "3840 × 2160" */
export function sizeText(size: VideoSize): string {
  const { width, height } = pixelsOf(size);
  return `${width} × ${height}`;
}

const SIZE_NAMES: Record<VideoSize, string> = { '3840x2160': '4K', '2560x1440': '1440p', '1920x1080': '1080p' };

/** "4K (3840 × 2160)" */
export const sizeLabel = (size: VideoSize): string => `${SIZE_NAMES[size]} (${sizeText(size)})`;

/** "3840 × 2160 at 60 frames per second" */
export const exportChoiceText = ({ size, fps }: ExportChoice): string =>
  `${sizeText(size)} at ${fps} frames per second`;

/**
 * "2026-12-17-eurostar-paris-london-atlas.mp4", or ".png" for a still image. With several legs, without the operator. Without
 * what the user hid in the video either: some sites propose the name of the file as title.
 */
export function exportFileName(project: VideoProject, extension: 'mp4' | 'png'): string {
  const { legs, from, to, look, hiddenTexts } = project;
  const first = legs.at(0)?.leg;
  const date = hiddenTexts.includes('date') ? undefined : first?.serviceDate;
  const hasTrain = legs.length === 1 && !hiddenTexts.includes('train');
  const train = hasTrain ? (first?.operator ?? first?.serviceName) : undefined;
  const parts = [date, train, from, to, look].map((part) => toFileNamePart(part ?? ''));
  return `${parts.filter(Boolean).join('-')}.${extension}`;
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
