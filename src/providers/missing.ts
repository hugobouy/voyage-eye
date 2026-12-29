import type { MissingTimetable } from '../core/timetable.ts';

/** What people may look for and not find. Details and dates checked: docs/in-depth/data-sources.md. */
export const MISSING_TIMETABLES: MissingTimetable[] = [
  { country: 'IT', name: 'Trenord', reason: 'its timetable is not read' },
  { country: 'ES', name: 'Ouigo España', reason: 'its timetable seems to need an access key' },
  { country: 'ES', name: 'Iryo', reason: 'no published timetable was found' },
  { country: 'GB', name: 'British trains', reason: 'their timetable needs an account' },
];
