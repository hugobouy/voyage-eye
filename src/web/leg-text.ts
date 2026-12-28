import { distance } from '../core/distance.ts';
import type { Leg } from '../core/journey.ts';
import { courseOf, isSameCourse, type LegCourse } from '../core/legs.ts';
import { endDate, formatDate } from './journey-text.ts';
import { formatDistance } from './route-text.ts';

// What the page says about how a leg fits in its journey.

/**
 * Metres. Two legs often meet at different places of one city: 4 km from Paris Nord to Gare de Lyon, 14 km from Caen
 * station to its ferry port. Further than this, a leg is probably missing, or a station of the same name was chosen.
 */
const FAR_APART = 20_000;

/** What looks wrong between a leg and the one before. The user may be right, so nothing is refused. */
export function legWarnings(before: Leg | undefined, leg: Leg): string[] {
  const end = before?.calls.at(-1)?.station;
  const start = leg.calls.at(0)?.station;
  if (!before || !end || !start) return [];
  const warnings: string[] = [];
  const gap = distance(end.position, start.position);
  if (gap > FAR_APART) {
    warnings.push(
      `Starts at ${start.name}, about ${formatDistance(gap)} from ${end.name}, where the leg before ends. Is a leg missing?`,
    );
  }
  if (leg.serviceDate < endDate(before)) {
    warnings.push(
      `Dated before the end of the leg before, on ${formatDate(endDate(before))}. Check the dates and the order.`,
    );
  }
  return warnings;
}

/** Said before saving. Undefined when the leg has no via points, or keeps them. */
export function describeLostVia(leg: Leg, viaCount: number, next: LegCourse): string | undefined {
  if (viaCount === 0 || isSameCourse(courseOf(leg), next)) return undefined;
  const points = viaCount === 1 ? 'the via point' : `the ${viaCount} via points`;
  return `Saving removes ${points} of this leg, because its stations or its type of transport change.`;
}
