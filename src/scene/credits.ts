import { firstLeg } from '../core/journey.ts';
import { isPort } from '../core/station-list.ts';
import type { VideoProject } from './project.ts';
import { dateText, distanceText, trainTexts } from './texts.ts';

/** The text to paste in the description of the video. The sources require it. */
export function credits(project: VideoProject): string {
  const { from, to } = project;
  const { leg, path } = firstLeg(project);
  const { credit, snapshotDate } = leg.provenance;
  return [
    `${from} to ${to}, ${dateText(leg.serviceDate)}, ${trainTexts(leg).join(', ')}`,
    path.isIndicative
      ? `The dashed line (about ${distanceText(path.distance)}) is only indicative. It joins the stops, and is not the real route.`
      : `The route shown (${distanceText(path.distance)}) is the most likely line. It was calculated, and is not a record of where the train ran.`,
    '',
    'Map data: © OpenStreetMap contributors, ODbL, https://www.openstreetmap.org/copyright',
    'Map: OpenFreeMap, https://openfreemap.org, © OpenMapTiles, https://openmaptiles.org. Design CC BY 4.0, https://creativecommons.org/licenses/by/4.0/, colours changed.',
    ...(leg.calls.every(({ station }) => isPort(station))
      ? []
      : ['Stations: Trainline, ODbL, https://github.com/trainline-eu/stations']),
    ...(credit ? [`Timetable: ${credit}${snapshotDate ? `, saved on ${dateText(snapshotDate)}` : ''}`] : []),
  ].join('\n');
}
