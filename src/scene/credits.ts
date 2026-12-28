import type { Provenance } from '../core/journey.ts';
import { isPort } from '../core/station-list.ts';
import type { VideoLeg, VideoProject } from './project.ts';
import { dateText, distanceText, trainTexts } from './texts.ts';

const PROVENANCE: Record<Provenance['kind'], string> = {
  scheduled: 'from a timetable',
  observed: 'from recorded times',
  manual: 'entered by hand',
};

/**
 * Whether viewers can open the repository, and so the page the short credits link to. Until then the full credits come
 * first. To change when the repository becomes public.
 */
export const IS_REPOSITORY_PUBLIC = false;

const FULL_CREDITS = 'https://github.com/hugobouy/voyage-eye/blob/main/docs/credits.md';

/**
 * The full text to paste in the description of the video. The sources require it. What it can say about them is also in
 * docs/credits.md, for viewers who only have the short text.
 */
export function credits(project: VideoProject): string {
  const { legs } = project;
  return [
    ...(legs.length === 1 ? legs.flatMap((leg) => aboutOneLeg(project, leg)) : aboutLegs(project)),
    '',
    'Map data: © OpenStreetMap contributors, ODbL, https://www.openstreetmap.org/copyright',
    'Map: OpenFreeMap, https://openfreemap.org, © OpenMapTiles, https://openmaptiles.org. Design CC BY 4.0, https://creativecommons.org/licenses/by/4.0/, colours changed.',
    ...(legs.every(({ leg }) => leg.calls.every(({ station }) => isPort(station)))
      ? []
      : ['Stations: Trainline, ODbL, https://github.com/trainline-eu/stations']),
    ...timetables(legs),
  ].join('\n');
}

/**
 * The short text, which leaves the rest to the page it links to. It starts with what is the same for every video, so that
 * a description with several of them has it once, then the timetables of each.
 */
export function shortCredits({ legs }: VideoProject): string {
  return [
    'Map: © OpenStreetMap contributors, https://www.openstreetmap.org/copyright, © OpenMapTiles, https://openmaptiles.org',
    `Full credits, and what the lines mean: ${FULL_CREDITS}`,
    ...timetables(legs, 'short'),
  ].join('\n');
}

const aboutOneLeg = ({ from, to }: VideoProject, { leg, path }: VideoLeg): string[] => [
  `${from} to ${to}, ${dateText(leg.serviceDate)}, ${trainTexts(leg).join(', ')}`,
  path.isIndicative
    ? `The dashed line (about ${distanceText(path.distance)}) is only indicative. It joins the stops, and is not the real route.`
    : `The route shown (${distanceText(path.distance)}) is the most likely line. It was calculated, and is not a record of where the train ran.`,
];

function aboutLegs({ from, to, legs }: VideoProject): string[] {
  return [
    `${from} to ${to}`,
    ...legs.map(({ leg, path }, index) => {
      const names = [leg.calls.at(0), leg.calls.at(-1)].map((call) => call?.station.name);
      const line = path.isIndicative
        ? `dashed line, about ${distanceText(path.distance)}`
        : `solid line, ${distanceText(path.distance)}`;
      return `${index + 1}. ${names.join(' to ')}, ${dateText(leg.serviceDate)}, ${trainTexts(leg).join(', ')} (${PROVENANCE[leg.provenance.kind]}; ${line})`;
    }),
    ...(legs.some(({ path }) => !path.isIndicative)
      ? ['Solid lines are the most likely route. They were calculated, and are not a record of where the trains ran.']
      : []),
    ...(legs.some(({ path }) => path.isIndicative)
      ? ['Dashed lines are only indicative. They join the stops, and are not the real route.']
      : []),
  ];
}

/** Each source once, with all the days it was saved. */
function timetables(legs: VideoLeg[], length: 'full' | 'short' = 'full'): string[] {
  const sources = new Map<string, { shortCredit?: string; days: Set<string> }>();
  for (const { leg } of legs) {
    const { credit, shortCredit, snapshotDate } = leg.provenance;
    if (!credit) continue;
    const source = sources.get(credit) ?? { days: new Set() };
    if (shortCredit) source.shortCredit = shortCredit;
    if (snapshotDate) source.days.add(snapshotDate);
    sources.set(credit, source);
  }
  return [...sources].map(([credit, { shortCredit, days }]) => {
    // Legs saved before short credits existed only have the full one.
    const text = length === 'short' ? (shortCredit ?? credit) : credit;
    const dates = [...days].sort().map(dateText);
    return `Timetable: ${text}${dates.length > 0 ? `, saved on ${dates.join(' and ')}` : ''}`;
  });
}
