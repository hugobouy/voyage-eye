import { formatDate, formatDistance } from '../core/format.ts';
import type { Leg, Provenance } from '../core/journey.ts';
import { isPort } from '../core/station-list.ts';
import type { VideoLeg, VideoProject } from './project.ts';
import { trainTexts } from './texts.ts';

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

/** Videos already published link to it: never move this page, and never remove a source from it. */
const FULL_CREDITS = 'https://github.com/hugobouy/voyage-eye/blob/main/docs/credits.md';

/**
 * The full text to paste in the description of the video. The sources require it. What it can say about them is also in
 * docs/credits.md, for viewers who only have the short text.
 *
 * It does not tell what the user hid in the video. The day a timetable was saved stays, because it is part of the credit.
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
    // The ODbL also asks to offer the database made for the route: that page says where it is.
    `More about the sources and their licences: ${FULL_CREDITS}`,
    ...timetables(project),
  ].join('\n');
}

/**
 * The short text, which leaves the rest to the page it links to. It starts with what is the same for every video, so that
 * a description with several of them has it once, then the timetables of each.
 */
export function shortCredits(project: VideoProject): string {
  return [
    'Map: © OpenStreetMap contributors, https://www.openstreetmap.org/copyright, © OpenMapTiles, https://openmaptiles.org',
    `Full credits, and what the lines mean: ${FULL_CREDITS}`,
    ...timetables(project, 'short'),
  ].join('\n');
}

function aboutOneLeg(project: VideoProject, { leg, path }: VideoLeg): string[] {
  const { from, to, format, hiddenTexts } = project;
  const distance = `${path.isIndicative ? 'about ' : ''}${formatDistance(path.distance, format)}`;
  const inBrackets = hiddenTexts.includes('distance') ? '' : ` (${distance})`;
  return [
    [`${from} to ${to}`, ...dateAndTrain(leg, project)].join(', '),
    path.isIndicative
      ? `The dashed line${inBrackets} is only indicative. It joins the stops, and is not the real route.`
      : `The route shown${inBrackets} is the most likely line. It was calculated, and is not a record of where the train ran.`,
  ];
}

const dateAndTrain = (leg: Leg, { format, hiddenTexts }: VideoProject): string[] => [
  ...(hiddenTexts.includes('date') ? [] : [formatDate(leg.serviceDate, format)]),
  ...(hiddenTexts.includes('train') ? [] : trainTexts(leg)),
];

function aboutLegs(project: VideoProject): string[] {
  const { from, to, legs, format, hiddenTexts } = project;
  return [
    `${from} to ${to}`,
    ...legs.map(({ leg, path }, index) => {
      const names = [leg.calls.at(0), leg.calls.at(-1)].map((call) => call?.station.name);
      const distance = `, ${path.isIndicative ? 'about ' : ''}${formatDistance(path.distance, format)}`;
      const line = `${path.isIndicative ? 'dashed' : 'solid'} line${hiddenTexts.includes('distance') ? '' : distance}`;
      const about = [names.join(' to '), ...dateAndTrain(leg, project)].join(', ');
      return `${index + 1}. ${about} (${PROVENANCE[leg.provenance.kind]}; ${line})`;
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
function timetables({ legs, format }: VideoProject, length: 'full' | 'short' = 'full'): string[] {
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
    const dates = [...days].sort().map((date) => formatDate(date, format));
    return `Timetable: ${text}${dates.length > 0 ? `, saved on ${dates.join(' and ')}` : ''}`;
  });
}
