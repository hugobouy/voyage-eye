import type { SavedJourney } from '../core/api.ts';
import { formatDistance, type TextFormat } from '../core/format.ts';
import type { Call } from '../core/journey.ts';
import type { Path, PathFailure, PathPointRef, ViaPoint } from '../core/path.ts';
import type { FailureCode } from './api.ts';
import type { LegRoute } from './leg-routes.ts';

// What the page of a journey says about a route, its via points and what went wrong.

export interface RouteFailure {
  /** What did not work: saving the via points or the options of the video, or finding the line. */
  step: 'save' | 'save-video' | 'find';
  code: FailureCode;
  /** Only with "path-not-found". */
  failure?: PathFailure | undefined;
}

const OUTDATED = 'The journey was changed in another tab.';
/** Said when it was read again. */
export const NOW_AS_SAVED = `${OUTDATED} It is now shown as it is saved.`;

const RAIL_DATA_LIMIT =
  'The rail data covers France, Great Britain, Italy, Spain, Belgium, the Netherlands and western Germany only.';

/** How near a railway a point must be. The path finder looks 500 m around it, and 0.3 miles are a little less. */
export const NEAR_RAILWAY: Record<TextFormat['distance'], string> = { km: '500 m', mi: '0.3 miles' };

/** The length of an indicative line says little about the real one. */
export function describeDistance(
  { distance, isIndicative }: Pick<Path, 'distance' | 'isIndicative'>,
  format: TextFormat,
): string {
  const length = formatDistance(distance, format);
  return isIndicative ? `About ${length}` : `${length} by rail`;
}

/** "390 km" or "about 390 km", of the whole journey. Undefined as long as a leg has no route. */
export function describeLength(legRoutes: LegRoute[], format: TextFormat): string | undefined {
  const paths = legRoutes.flatMap(({ status, route }) => (status.kind === 'found' && route.path) || []);
  if (paths.length < legRoutes.length) return undefined;
  const length = formatDistance(
    paths.reduce((sum, { distance }) => sum + distance, 0),
    format,
  );
  return paths.some(({ isIndicative }) => isIndicative) ? `about ${length}` : length;
}

/** Of the whole journey, from what is saved. A part of the distance must not pass for all of it. */
export function describeTotalDistance({ legs }: SavedJourney, format: TextFormat): string {
  const sketches = legs.flatMap(({ sketch }) => sketch ?? []);
  if (sketches.length < legs.length) return 'No distance yet: its route is not found';
  const total = {
    distance: sketches.reduce((sum, { distance }) => sum + distance, 0),
    isIndicative: sketches.some(({ isIndicative }) => isIndicative),
  };
  return describeDistance(total, format);
}

/** "A, B and C" */
export const names = new Intl.ListFormat('en-GB', { type: 'conjunction' });
const MAX_NAMES = 3;

/** For a train that is not saved yet. Undefined when all its stops have a railway nearby. */
export function describeMissingRoute(calls: Call[], withoutTrack: ReadonlySet<string>): string | undefined {
  const stops = calls.filter(({ station }) => withoutTrack.has(station.id)).map(({ station }) => station.name);
  if (stops.length === 0) return undefined;
  const others = stops.length - MAX_NAMES;
  const named = others > 1 ? [...stops.slice(0, MAX_NAMES), `${others} other stops`] : stops;
  return `Route not available: no rail data near ${names.format(named)}.`;
}

export const countViaPoints = (count: number): string => (count === 1 ? '1 via point' : `${count} via points`);

/** "Via point 1, between Paris and Lyon" */
export function describeViaPoint(calls: Call[], { afterCall }: ViaPoint, index: number): string {
  return `Via point ${index + 1}, between ${stopName(calls, afterCall)} and ${stopName(calls, afterCall + 1)}`;
}

export function failureTitle({ step, code }: RouteFailure): string {
  if (step === 'save') return 'Via points not saved';
  if (step === 'save-video') return 'Choices not saved';
  return code === 'rail-network-unavailable' ? 'Rail network not available' : 'Route not found';
}

export function failureMessage({ step, code, failure }: RouteFailure, calls: Call[], format: TextFormat): string {
  if (failure) return describePathFailure(failure, calls, format);
  const next = step === 'find' ? '' : 'Your last changes are only on this page.';
  return `${causeOf(code)} ${next}`.trim();
}

function causeOf(code: FailureCode): string {
  switch (code) {
    case 'rail-network-unavailable':
      return 'The rail network (rail/ways.opl) is not in the data folder. Run scripts/rail-network.sh in the Voyage Eye folder, then try again.';
    case 'unreachable':
      return 'Cannot reach the local server. Check that Voyage Eye is still running.';
    case 'not-found':
      return 'This journey, or this leg of it, no longer exists. It may have been deleted in another tab.';
    case 'conflict':
      return OUTDATED;
    case 'forbidden':
      return 'Open this page at 127.0.0.1, with the same port, and try again.';
    default:
      return 'Something went wrong in the local server. Its log has the details.';
  }
}

function describePathFailure(failure: PathFailure, calls: Call[], format: TextFormat): string {
  if (failure.reason === 'no-track') {
    const { point } = failure;
    const advice = point.kind === 'via' ? 'Move it or remove it.' : RAIL_DATA_LIMIT;
    return `No railway within ${NEAR_RAILWAY[format.distance]} of ${pointName(point, calls)}. ${advice}`;
  }
  const { from, to } = failure;
  const viaNames = [from, to].filter(({ kind }) => kind === 'via').map((point) => pointName(point, calls));
  const advice = viaNames.length > 0 ? `Move or remove ${viaNames.join(' or ')}.` : RAIL_DATA_LIMIT;
  return `No railway found from ${pointName(from, calls)} to ${pointName(to, calls)}. ${advice}`;
}

function pointName({ kind, index }: PathPointRef, calls: Call[]): string {
  return kind === 'via' ? `via point ${index + 1}` : stopName(calls, index);
}

function stopName(calls: Call[], index: number): string {
  return calls[index]?.station.name ?? `stop ${index + 1}`;
}
