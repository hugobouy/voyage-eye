import { formatDistance, type TextFormat } from '../core/format.ts';
import type { Leg } from '../core/journey.ts';
import type { Path } from '../core/path.ts';

export const CREDIT = 'OpenFreeMap © OpenMapTiles  Data from OpenStreetMap';
export const MADE_WITH = 'Made with Voyage Eye, free on GitHub';

/** The distance shown in the video, at the end or on the way. */
export const counterText = (
  { isIndicative }: Pick<Path, 'distance' | 'isIndicative'>,
  metres: number,
  format: TextFormat,
): string => `${isIndicative ? 'About ' : ''}${formatDistance(metres, format)}`;

/** The name of the train, ferry or bus, then its operator unless the name already says it. */
export function trainTexts({ serviceName, operator }: Leg): string[] {
  if (!operator || serviceName.toLowerCase().includes(operator.toLowerCase())) return [serviceName];
  return [serviceName, operator];
}
