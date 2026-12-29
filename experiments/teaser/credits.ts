import { credits } from '../../src/scene/credits.ts';
import { type JourneyId, type Journeys, projectOf } from './journeys.ts';
import type { Film } from './storyboard.ts';

/** For the description of the video: the credits that the app writes for each journey, with each source once. */
export function creditsOf(film: Film, journeys: Journeys): string {
  const ids = new Set<JourneyId>();
  for (const shot of film.shots) if (shot.kind === 'journey') ids.add(shot.journey);
  const about: string[] = [];
  const sources = new Set<string>();
  for (const id of ids) {
    const [journey, used] = credits(projectOf(id, journeys)).split('\n\n') as [string, string];
    about.push(journey);
    for (const source of used.split('\n')) sources.add(source);
  }
  return [
    'Voyage Eye turns a past train journey into an animated map video, on your own computer.',
    'Free and open source: https://github.com/hugobouy/voyage-eye',
    '',
    'The journeys shown are invented examples. A timetable says what was planned: it is not proof that a train ran.',
    'The British train was entered by hand, without a timetable.',
    'None of the companies and organisations named here made, checked or endorsed this video.',
    '',
    ...about.flatMap((journey) => [journey, '']),
    // The map and the stations come before the timetables.
    ...[...sources].sort((a, b) => Number(a.startsWith('Timetable')) - Number(b.startsWith('Timetable'))),
    'Typeface: IBM Plex Sans, SIL Open Font License 1.1',
    '',
  ].join('\n');
}
