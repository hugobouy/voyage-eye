import { randomUUID } from 'node:crypto';
import type { NewViaPoints, SavedLeg } from '../core/api.ts';
import type { Leg } from '../core/journey.ts';
import { courseOf, isSameCourse, MAX_LEGS } from '../core/legs.ts';

// How the legs of a saved journey change. Each function gives the new list, or undefined when there is no such leg.

/** The request is correct, but not possible for the journey as it is now. It may have changed in another tab. */
export class ConflictError extends Error {}

export function newLeg(leg: Leg): SavedLeg {
  return { ...leg, id: randomUUID(), via: [] };
}

export function addLeg(legs: SavedLeg[], leg: Leg): SavedLeg[] {
  if (legs.length >= MAX_LEGS) throw new ConflictError(`A journey has at most ${MAX_LEGS} legs`);
  return [...legs, newLeg(leg)];
}

/**
 * The leg keeps its id, and its via points if it still goes through the same stations. Its sketch too: the store removes
 * the one of another route.
 */
export function replaceLeg(legs: SavedLeg[], legId: string, leg: Leg): SavedLeg[] | undefined {
  return changeLeg(legs, legId, (old) => ({
    ...leg,
    id: legId,
    via: isSameCourse(courseOf(old), courseOf(leg)) ? old.via : [],
    ...(old.sketch && { sketch: old.sketch }),
  }));
}

/** Replaces all via points of a leg, if it still goes the way they were placed for. */
export function setVia(legs: SavedLeg[], legId: string, { via, course }: NewViaPoints): SavedLeg[] | undefined {
  return changeLeg(legs, legId, (leg) => {
    if (!isSameCourse(courseOf(leg), course)) throw new ConflictError('The leg now has other stations or another mode');
    return { ...leg, via };
  });
}

export function changeLeg(
  legs: SavedLeg[],
  legId: string,
  change: (leg: SavedLeg) => SavedLeg,
): SavedLeg[] | undefined {
  if (!legs.some(({ id }) => id === legId)) return undefined;
  return legs.map((leg) => (leg.id === legId ? change(leg) : leg));
}

export function removeLeg(legs: SavedLeg[], legId: string): SavedLeg[] | undefined {
  const remaining = legs.filter(({ id }) => id !== legId);
  if (remaining.length === legs.length) return undefined;
  if (remaining.length === 0) throw new ConflictError('The only leg cannot be removed. Delete the journey instead');
  return remaining;
}

/** `legIds` has no id twice. */
export function orderLegs(legs: SavedLeg[], legIds: string[]): SavedLeg[] {
  const ordered = legIds.flatMap((legId) => legs.find(({ id }) => id === legId) ?? []);
  if (ordered.length !== legs.length || legIds.length !== legs.length) {
    throw new ConflictError('legIds must have each leg of the journey exactly once');
  }
  return ordered;
}
