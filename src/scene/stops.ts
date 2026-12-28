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

/** A stop, with the names it is known by: two stations can share it, and the title can name it differently. */
interface Place extends PlacedStop {
  names: string[];
  isChange: boolean;
}

/** All stops with a dot, in travel order. With several legs, each place is there once, however often it is visited. */
export function stopsOf(project: VideoProject, trip: Trip, finalView: View): PlacedStop[] {
  const visits = visitsOf(project, trip);
  if (project.legs.length === 1) return visits.flat();

  const pixels = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) * scaleAt(finalView.zoom);
  const isTouching = (a: Place, b: Place) => pixels(a.position, b.position) < TOUCHING;
  const isSameStation = (a: Place, b: Place) =>
    pixels(a.position, b.position) < SAME_STATION && a.names.some((name) => b.names.includes(name));
  // Seen from far, two towns can touch as well. Only the stations of one town become one stop, and never those where the
  // traveller stayed on the train.
  const isSameTown = (a: Place, b: Place) =>
    isKeyStop(a) && isKeyStop(b) && isTouching(a, b) && a.names.some((x) => b.names.some((y) => sharedName(x, y)));

  const departure = visits[0]?.[0] as Place;
  const arrival = visits.at(-1)?.at(-1) as Place;
  // There and back: both paths end on their own track, but one name is enough.
  if (departure.name === arrival.name && isSameStation(departure, arrival)) arrival.position = departure.position;

  // The ends come first, so that they win over the other visits. Each keeps its own title name.
  const places = [departure, arrival];
  let previous = departure;
  visits.forEach((calls, legIndex) => {
    calls.forEach((visit, call) => {
      if (visit === departure || visit === arrival) return;
      const isNextDeparture = legIndex > 0 && call === 0;
      const place =
        places.find((other) => isSameStation(other, visit)) ??
        (isNextDeparture && isTouching(previous, visit) ? previous : undefined) ??
        places.find((other) => isSameTown(other, visit));
      if (place) join(place, visit);
      else places.push(visit);
      previous = place ?? visit;
    });
  });
  for (const place of places) {
    if (place.isChange) place.scale = 2 ** (viewAt(trip, place.arrival).zoom - finalView.zoom);
  }
  const [, , ...between] = places;
  return [departure, ...between, arrival];
}

/** The calls of each leg. */
function visitsOf({ legs, from, to }: VideoProject, trip: Trip): Place[][] {
  return legs.map(({ leg, path }, legIndex) => {
    const route = trip.routes[legIndex] as Route;
    const indexes = callIndexes(leg, path);
    const lastCall = leg.calls.length - 1;
    return leg.calls.map(({ station }, call) => {
      const isDeparture = legIndex === 0 && call === 0;
      const isArrival = legIndex === legs.length - 1 && call === lastCall;
      const metres = route.metres[indexes[call] as number] ?? 0;
      const arrival = arrivalAt(metres, route.distance, trip.spans[legIndex] as Span, legIndex === 0);
      const name = isDeparture ? from : isArrival ? to : station.name;
      const isEnd = isDeparture || isArrival;
      return {
        name,
        names: [name, station.name],
        position: route.points[indexes[call] as number] ?? toWorld(station.position),
        isEnd,
        isChange: !isEnd && (call === 0 || call === lastCall),
        arrival,
      };
    });
  });
}

/** Where a leg starts or ends. */
const isKeyStop = ({ isEnd, isChange }: Place): boolean => isEnd || isChange;

/** Adds a later visit to a place. An end stays an end, and a stop on the way becomes a change if the visit is one. */
function join(place: Place, visit: Place) {
  place.names.push(...visit.names);
  if (place.isEnd || !visit.isChange) return;
  place.name = place.isChange ? sharedName(place.name, visit.name) || place.name : visit.name;
  place.isChange = true;
}

/**
 * Words that say nothing alone, and nothing at the end of a name: "Paris Gare" or "Torino Porta" is not a place. From the
 * names that nearby stations share in the countries we know.
 */
const INCOMPLETE = new Set(
  [
    '- – a the le la les l’ il el los las den het de du des di del della dei am an im in sur sous en aux',
    'saint sainte st st. ste san santa santo sant sant’ bad new north south east west groß',
    'gare station estación bahnhof s-bahnhof bussteig gleis terminal aéroport port',
    'porta porte puerta piazza place plaza plaça via rue avenue avenida calle passeig campo ponte pont puente torre villa',
  ].flatMap((words) => words.split(' ')),
);

/** "Paris" for "Paris Gare du Nord" and "Paris Gare de Lyon". Empty when they share nothing. */
function sharedName(a: string, b: string): string {
  if (a === b) return a;
  const others = b.split(' ');
  const shared: string[] = [];
  for (const word of a.split(' ')) {
    if (word !== others[shared.length]) break;
    shared.push(word);
  }
  while (INCOMPLETE.has((shared.at(-1) ?? '').toLowerCase())) shared.pop();
  return shared.join(' ');
}
