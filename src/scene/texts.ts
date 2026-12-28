import type { Leg } from '../core/journey.ts';
import type { Path } from '../core/path.ts';

export const CREDIT = 'OpenFreeMap © OpenMapTiles  Data from OpenStreetMap';
export const MADE_WITH = 'Made with Voyage Eye, free on GitHub';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const numberFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });

/** From "2026-12-17" to "17 December 2026". */
export const dateText = (serviceDate: string): string => dateFormat.format(new Date(`${serviceDate}T00:00:00Z`));

export const distanceText = (metres: number): string => `${numberFormat.format(metres / 1000)} km`;

/** The distance shown in the video, at the end or on the way. */
export const counterText = ({ isIndicative }: Pick<Path, 'distance' | 'isIndicative'>, metres: number): string =>
  isIndicative ? `About ${distanceText(metres)}` : distanceText(metres);

/** The name of the train, ferry or bus, then its operator unless the name already says it. */
export function trainTexts({ serviceName, operator }: Leg): string[] {
  if (!operator || serviceName.toLowerCase().includes(operator.toLowerCase())) return [serviceName];
  return [serviceName, operator];
}
