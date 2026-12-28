import { formatDate, formatDistance } from '../core/format.ts';
import type { Provenance } from '../core/journey.ts';
import { isPort } from '../core/station-list.ts';
import type { VideoLeg, VideoProject } from './project.ts';
import { trainTexts } from './texts.ts';

const PROVENANCE: Record<Provenance['kind'], string> = {
  scheduled: 'from a timetable',
  observed: 'from recorded times',
  manual: 'entered by hand',
};

/** The text to paste in the description of the video. The sources require it. */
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
    ...timetables(project),
  ].join('\n');
}

const aboutOneLeg = ({ from, to, format }: VideoProject, { leg, path }: VideoLeg): string[] => [
  `${from} to ${to}, ${formatDate(leg.serviceDate, format)}, ${trainTexts(leg).join(', ')}`,
  path.isIndicative
    ? `The dashed line (about ${formatDistance(path.distance, format)}) is only indicative. It joins the stops, and is not the real route.`
    : `The route shown (${formatDistance(path.distance, format)}) is the most likely line. It was calculated, and is not a record of where the train ran.`,
];

function aboutLegs({ from, to, legs, format }: VideoProject): string[] {
  return [
    `${from} to ${to}`,
    ...legs.map(({ leg, path }, index) => {
      const names = [leg.calls.at(0), leg.calls.at(-1)].map((call) => call?.station.name);
      const line = path.isIndicative
        ? `dashed line, about ${formatDistance(path.distance, format)}`
        : `solid line, ${formatDistance(path.distance, format)}`;
      return `${index + 1}. ${names.join(' to ')}, ${formatDate(leg.serviceDate, format)}, ${trainTexts(leg).join(', ')} (${PROVENANCE[leg.provenance.kind]}; ${line})`;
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
function timetables({ legs, format }: VideoProject): string[] {
  const days = new Map<string, Set<string>>();
  for (const { leg } of legs) {
    const { credit, snapshotDate } = leg.provenance;
    if (!credit) continue;
    const saved = days.get(credit) ?? new Set();
    if (snapshotDate) saved.add(snapshotDate);
    days.set(credit, saved);
  }
  return [...days].map(([credit, saved]) => {
    const dates = [...saved].sort().map((date) => formatDate(date, format));
    return `Timetable: ${credit}${dates.length > 0 ? `, saved on ${dates.join(' and ')}` : ''}`;
  });
}
