import { distance } from '../core/distance.ts';
import { formatDate, formatDistance, type TextFormat } from '../core/format.ts';
import type { Leg } from '../core/journey.ts';
import { courseOf, isSameCourse, type LegCourse } from '../core/legs.ts';
import { endDate } from './journey-text.ts';
import type { LegRoute } from './leg-routes.ts';
import { names } from './route-text.ts';

// What the page says about how a leg fits in its journey.

/**
 * Metres. Two legs often meet at different places of one city: 4 km from Paris Nord to Gare de Lyon, 14 km from Caen
 * station to its ferry port. Further than this, a leg is probably missing, or a station of the same name was chosen.
 */
const FAR_APART = 20_000;

/** What looks wrong between a leg and the one before. The user may be right, so nothing is refused. */
export function legWarnings(before: Leg | undefined, leg: Leg, format: TextFormat): string[] {
  const end = before?.calls.at(-1)?.station;
  const start = leg.calls.at(0)?.station;
  if (!before || !end || !start) return [];
  const warnings: string[] = [];
  const gap = distance(end.position, start.position);
  if (gap > FAR_APART) {
    warnings.push(
      `Starts at ${start.name}, about ${formatDistance(gap, format)} from ${end.name}, where the leg before ends. Is a leg missing?`,
    );
  }
  if (leg.serviceDate < endDate(before)) {
    warnings.push(
      `Dated before the end of the leg before, on ${formatDate(endDate(before), format)}. Check the dates and the order.`,
    );
  }
  return warnings;
}

/** Tells legs apart that have the same name, such as "Bus". */
export const legLabel = ({ serviceName }: Leg, index: number): string => `leg ${index + 1} (${serviceName})`;

/** This text is always in sight, so it must stay short. The card of each leg says the same about it. */
const isShort = (labels: string[]): boolean =>
  labels.length === 1 || (labels.length === 2 && labels.join().length < 70);

/** What a journey of several legs still misses for its video. Undefined when every leg has its route. */
export function describeMissingRoutes(legRoutes: LegRoute[]): string | undefined {
  const labelsOf = (kind: LegRoute['status']['kind']) =>
    legRoutes.flatMap(({ leg, status }, index) => (status.kind === kind ? [legLabel(leg, index)] : []));
  const [failed, finding] = [labelsOf('failed'), labelsOf('finding')];
  if (failed.length > 0) {
    const which = isShort(failed) ? `Not available: ${names.format(failed)}` : `${failed.length} legs have no route`;
    return `A video needs the route of every leg. ${which}.`;
  }
  if (finding.length === 0) return undefined;
  return `Finding the route of ${isShort(finding) ? names.format(finding) : `${finding.length} legs`}…`;
}

/** Said before saving. Undefined when the leg has no via points, or keeps them. */
export function describeLostVia(leg: Leg, viaCount: number, next: LegCourse): string | undefined {
  if (viaCount === 0 || isSameCourse(courseOf(leg), next)) return undefined;
  const points = viaCount === 1 ? 'the via point' : `the ${viaCount} via points`;
  return `Saving removes ${points} of this leg, because its stations or its type of transport change.`;
}
