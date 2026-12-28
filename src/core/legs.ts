import type { Leg, Mode } from './journey.ts';

/** The server refuses more legs in a journey. */
export const MAX_LEGS = 20;

/** What decides where a leg goes. */
export interface LegCourse {
  mode: Mode;
  /** In travel order. */
  stationIds: string[];
}

export function courseOf({ mode, calls }: Leg): LegCourse {
  return { mode, stationIds: calls.map(({ station }) => station.id) };
}

/** When a leg changes, its via points only still make sense if it goes through the same stations in the same way. */
export function isSameCourse(a: LegCourse, b: LegCourse): boolean {
  return (
    a.mode === b.mode &&
    a.stationIds.length === b.stationIds.length &&
    a.stationIds.every((id, index) => id === b.stationIds[index])
  );
}
