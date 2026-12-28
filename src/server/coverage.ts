import type { Coverage } from '../core/api.ts';
import type { MissingTimetable, TimetableSource } from '../core/timetable.ts';
import type { RailRegion } from '../modes/rail/regions.ts';

type Timetable = Pick<TimetableSource, 'name' | 'domesticIn' | 'internationalIn' | 'savedDays'>;

/** Puts together what the timetables and the railways cover. Asked each time: the user may have just added a copy. */
export function createCoverage(
  timetables: Timetable[],
  missing: MissingTimetable[],
  regions: RailRegion[],
  hasRailNetwork: () => Promise<boolean>,
): () => Promise<Coverage> {
  // A set keeps the first place of each.
  const countries = new Set([
    ...timetables.flatMap(({ domesticIn }) => domesticIn),
    ...missing.map(({ country }) => country),
    ...regions.map(({ country }) => country),
    ...timetables.flatMap(({ internationalIn }) => internationalIn),
  ]);

  const covered = [...countries].map((country) => {
    const railways = regions.filter((region) => region.country === country);
    return {
      country,
      domestic: timetables.filter(({ domesticIn }) => domesticIn.includes(country)).map(({ name }) => name),
      international: timetables
        .filter(({ internationalIn }) => internationalIn.includes(country))
        .map(({ name }) => name),
      missing: missing.filter((each) => each.country === country).map(({ name, reason }) => ({ name, reason })),
      hasRailways: railways.length > 0,
      railwaysOnlyIn: railways.flatMap(({ part }) => part ?? []),
    };
  });

  return async () => ({
    countries: covered,
    timetables: await Promise.all(
      timetables.map(async ({ name, savedDays }) => {
        const saved = await savedDays();
        return { name, ...(saved && { saved }) };
      }),
    ),
    hasRailNetwork: await hasRailNetwork(),
  });
}
