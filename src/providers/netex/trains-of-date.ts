import type { TimetableCall, TimetableTrain } from '../../core/timetable.ts';
import { isCovered } from '../copies.ts';
import type { Feed, Train } from './feeds.ts';

/**
 * The trains of a date and of the day before, whose night trains are still running. Undefined when the copy does not
 * cover the date.
 */
export function trainsOfDate(trains: Train[], date: string, feed: Feed): TimetableTrain[] | undefined {
  const counts = countByDay(trains);
  if (!isCovered(counts.get(date) ?? 0, Math.max(0, ...counts.values()))) return undefined;
  const day = Temporal.PlainDate.from(date);
  return [day.subtract({ days: 1 }), day].flatMap((serviceDay) => {
    const toTime = createClock(serviceDay, feed.timeZone);
    return withoutRepeats(trains.filter(({ days }) => days.some((period) => runsOn(period, `${serviceDay}`)))).map(
      ({ id, serviceName, calls }) => ({
        id: `${feed.id}/${serviceDay}/${id}`,
        serviceName,
        operator: feed.operator,
        calls: calls.map(
          ({ stop, arrival, departure, canBoard, canAlight }): TimetableCall => ({
            stop,
            ...(arrival !== undefined && { arrival: toTime(arrival) }),
            ...(departure !== undefined && { departure: toTime(departure) }),
            canBoard,
            canAlight,
          }),
        ),
      }),
    );
  });
}

/** How many trains run on each day. */
function countByDay(trains: Train[]): Map<string, number> {
  // By period first: there are few different ones, and working with dates is slow.
  const byPeriod = new Map<string, { period: Train['days'][number]; trains: number }>();
  for (const period of trains.flatMap(({ days }) => days)) {
    const key = `${period.from} ${period.bits}`;
    const known = byPeriod.get(key);
    if (known) known.trains++;
    else byPeriod.set(key, { period, trains: 1 });
  }
  const counts = new Map<string, number>();
  for (const { period, trains } of byPeriod.values()) {
    const from = Temporal.PlainDate.from(period.from);
    for (const [i, bit] of [...period.bits].entries()) {
      if (bit !== '1') continue;
      const day = from.add({ days: i }).toString();
      counts.set(day, (counts.get(day) ?? 0) + trains);
    }
  }
  return counts;
}

function runsOn({ from, bits }: Train['days'][number], day: string): boolean {
  // Both are read as midnight UTC, where every day has 24 hours.
  return bits[(Date.parse(day) - Date.parse(from)) / 86_400_000] === '1';
}

/** Keeps the entry a train has of its own or, without one, the longest of its parts. */
function withoutRepeats(trains: Train[]): Train[] {
  const whole = trains.filter(({ isPart }) => !isPart);
  const names = new Set(whole.map(({ serviceName }) => serviceName));
  const parts = new Map<string, Train>();
  for (const train of trains) {
    if (!train.isPart || names.has(train.serviceName)) continue;
    const known = parts.get(train.serviceName);
    if (!known || train.calls.length > known.calls.length) parts.set(train.serviceName, train);
  }
  return [...whole, ...parts.values()];
}

/** Turns seconds after midnight into a time. The same ones come back often, and the calculation is slow. */
function createClock(day: Temporal.PlainDate, timeZone: string): (seconds: number) => number {
  const known = new Map<number, number>();
  return (seconds) => {
    const time =
      known.get(seconds) ??
      day
        .toPlainDateTime()
        // What the clock on the wall shows, also on the two nights when it changes.
        .add({ seconds })
        .toZonedDateTime(timeZone).epochMilliseconds;
    known.set(seconds, time);
    return time;
  };
}
