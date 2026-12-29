import { formatDate, formatDates, type TextFormat } from '../core/format.ts';
import type { Call, Journey, Leg, Provenance } from '../core/journey.ts';
import { trainTexts } from '../scene/texts.ts';
import { MODE_TEXTS } from './mode-text.ts';

// How a leg and a journey are put into words.

/** The calendar date here, as YYYY-MM-DD. */
export function localDate(now: Date): string {
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
}

export function describeRoute({ calls }: Leg): string {
  const first = calls.at(0)?.station.name ?? '';
  const last = calls.at(-1)?.station.name ?? '';
  return `${first} to ${last}`;
}

/** The date when a leg ends, at its last station. Without times, the date it starts. */
export function endDate({ calls, serviceDate }: Leg): string {
  return calls.at(-1)?.arrival?.slice(0, 'YYYY-MM-DD'.length) ?? serviceDate;
}

/** The train of a journey with one leg, or "Paris to Dublin" for several. */
export function journeyName({ legs }: Journey): string {
  const [first, ...others] = legs;
  return first && others.length === 0 ? first.serviceName : routeName({ legs });
}

/** "Paris to Dublin", from the first station to the last, whatever the number of legs. */
export function routeName({ legs }: Journey): string {
  const start = legs.at(0)?.calls.at(0)?.station.name ?? '';
  const end = legs.at(-1)?.calls.at(-1)?.station.name ?? '';
  return `${start} to ${end}`;
}

/** "17 December 2026", or "17 – 18 December 2026" for legs on several days, whatever their order. */
export function describeDates({ legs }: Journey, format: TextFormat): string {
  const dates = legs.flatMap((leg) => (legs.length === 1 ? [leg.serviceDate] : [leg.serviceDate, endDate(leg)])).sort();
  return formatDates(dates.at(0) ?? '', dates.at(-1) ?? '', format);
}

/** "3 legs: train, bus, train" */
export function describeLegs({ legs }: Journey): string {
  return `${legs.length} legs: ${legs.map(({ mode }) => MODE_TEXTS[mode].label.toLowerCase()).join(', ')}`;
}

/** "TGV INOUI 6607", "Ferry Ulysses, Irish Ferries" or "3 legs: train, bus, train" */
export function describeTransport(journey: Journey): string {
  const [first, ...others] = journey.legs;
  if (!first || others.length > 0) return describeLegs(journey);
  const text = trainTexts(first).join(', ');
  const { label } = MODE_TEXTS[first.mode];
  // The name of a ship or of a bus line does not say what it is. The one of a train does.
  return first.mode === 'rail' || text.toLowerCase().includes(label.toLowerCase()) ? text : `${label} ${text}`;
}

export function describeStops({ calls }: Leg): string {
  const count = Math.max(0, calls.length - 2);
  if (count === 0) return 'No stops in between';
  return count === 1 ? '1 stop in between' : `${count} stops in between`;
}

/** From "2026-12-17T08:42:00+01:00" to "08:42", as clocks at the station show it. */
const clockTime = (time: string): string => time.slice(11, 16);

/** "10:52 – 12:14", as clocks at each station show it. Says so when they do not show the same time. */
export function describeTimes({ calls }: Leg): string {
  const [first, last] = [calls.at(0), calls.at(-1)];
  const departure = first?.departure ?? '';
  const arrival = last?.arrival ?? '';
  const [leaves, arrives] = [departure.slice(0, 10), arrival.slice(0, 10)];
  // Just after midnight, a train to the west can arrive the day before.
  const day = arrives > leaves ? ' the next day' : arrives < leaves ? ' the day before' : '';
  const zones = first && last && !haveSameTime(first, last, arrival) ? ' (local times)' : '';
  return `${clockTime(departure)} – ${clockTime(arrival)}${day}${zones}`;
}

/** Paris and Madrid have different time zones, but their clocks show the same time. */
function haveSameTime(a: Call, b: Call, time: string): boolean {
  const [clockAtA, clockAtB] = [a, b].map(({ station: { timeZone } }) =>
    new Date(time).toLocaleString('en-GB', { timeZone }),
  );
  return clockAtA === clockAtB;
}

export function countTrains(count: number): string {
  return count === 1 ? '1 train' : `${count} trains`;
}

/** A timetable is a plan: never word it as proof that the train ran. */
export function describeProvenance(provenance: Provenance, format: TextFormat): string {
  const source = describeSource(provenance, format);
  return provenance.kind === 'scheduled' ? `${source}: what was planned, not proof that the train ran` : source;
}

/** For lists of legs, which say once for all that a timetable is a plan. */
export function describeSource({ kind, snapshotDate }: Provenance, format: TextFormat): string {
  const date = snapshotDate ? ` of ${formatDate(snapshotDate, format)}` : '';
  switch (kind) {
    case 'manual':
      return 'Entered by hand';
    case 'scheduled':
      return `From the timetable${date}`;
    case 'observed':
      return `From records${date} of the train running`;
  }
}
