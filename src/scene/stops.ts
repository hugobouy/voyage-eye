import { viewAt } from './camera.ts';
import type { Stop } from './labels.ts';
import { type Point, scaleAt, toWorld, type View } from './mercator.ts';
import type { VideoProject } from './project.ts';
import { callIndexes, type Route } from './route.ts';
import { arrivalAt, type Span } from './timeline.ts';
import type { Trip } from './trip.ts';

/** Two dots closer than this in the final view nearly touch: one is enough. Pixels. */
const TOUCHING = 24;
/** The same for two stops of the same name, which are one station. */
const SAME_STATION = 100;

export interface PlacedStop extends Stop {
  /** The first frame on which the traveller is there. Its name appears then, except at the ends. */
  arrival: number;
}

/** All stops with a dot, in travel order. An arrival and the next departure at almost the same place are one stop. */
export function stopsOf({ legs, from, to }: VideoProject, trip: Trip, finalView: View): PlacedStop[] {
  const pixels = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) * scaleAt(finalView.zoom);
  const isOnePlace = (a: Stop, b: Stop) =>
    pixels(a.position, b.position) < (a.name === b.name ? SAME_STATION : TOUCHING);

  const stops: PlacedStop[] = [];
  legs.forEach(({ leg, path }, legIndex) => {
    const route = trip.routes[legIndex] as Route;
    const indexes = callIndexes(leg, path);
    const lastCall = leg.calls.length - 1;
    leg.calls.forEach(({ station }, call) => {
      const isDeparture = legIndex === 0 && call === 0;
      const isArrival = legIndex === legs.length - 1 && call === lastCall;
      const isEnd = isDeparture || isArrival;
      const metres = route.metres[indexes[call] as number] ?? 0;
      const arrival = arrivalAt(metres, route.distance, trip.spans[legIndex] as Span, legIndex === 0);
      const stop: PlacedStop = {
        name: isDeparture ? from : isArrival ? to : station.name,
        position: route.points[indexes[call] as number] ?? toWorld(station.position),
        isEnd,
        arrival,
      };
      if (isEnd || (call !== 0 && call !== lastCall)) {
        stops.push(stop);
        return;
      }
      const previous = stops.at(-1);
      if (call === 0 && previous && isOnePlace(previous, stop)) {
        previous.name = sharedName(previous.name, stop.name);
        return;
      }
      stops.push({ ...stop, isChange: true, scale: 2 ** (viewAt(trip, arrival).zoom - finalView.zoom) });
    });
  });

  // There and back: both paths end on their own track, but one name is enough.
  const [first, last] = [stops[0], stops.at(-1)];
  if (legs.length > 1 && first && last && first.name === last.name && isOnePlace(first, last)) {
    last.position = first.position;
  }
  return stops;
}

/** Words that say nothing alone, and nothing at the end of a name: "Paris Gare" is not a place. */
const INCOMPLETE = /^(gare|station|port|saint|santa|san|st|de|du|des|la|le|les|the|-|–)$/i;

/** "Paris" for "Paris Gare du Nord" and "Paris Gare de Lyon". The first of the two names when they share nothing. */
function sharedName(a: string, b: string): string {
  if (a === b) return a;
  const others = b.split(' ');
  const shared: string[] = [];
  for (const word of a.split(' ')) {
    if (word !== others[shared.length]) break;
    shared.push(word);
  }
  while (INCOMPLETE.test(shared.at(-1) ?? '')) shared.pop();
  return shared.join(' ') || a;
}
