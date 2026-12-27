import { SaxesParser } from 'saxes';
import type { TimetableStop } from '../../core/timetable.ts';

/** One entry of a NeTEx file, with its references resolved. A train has several when it changes with the date. */
export interface Journey {
  id: string;
  /** At Trenitalia, the train number. */
  name: string;
  line: Line;
  days: DayPeriod[];
  /** In travel order. */
  calls: JourneyCall[];
}

export interface Line {
  /** For example "Frecciarossa". At Italo, the train numbers. */
  name: string;
  mode: string;
}

/** The days a train runs. */
export interface DayPeriod {
  /** YYYY-MM-DD */
  from: string;
  /** One character for each day, starting at `from`: "1" when it runs. */
  bits: string;
}

export interface JourneyCall {
  stop: Stop;
  /** Seconds after midnight on the first day, in local time. */
  arrival?: number;
  departure?: number;
  canBoard: boolean;
  canAlight: boolean;
}

export type Stop = TimetableStop & { code: string };

/** The elements we read. The rest of the file, mostly the shape of the lines, is passed over. */
const RECORDS = new Set([
  'UicOperatingPeriod',
  'DayTypeAssignment',
  'Line',
  'ScheduledStopPoint',
  'ServiceJourneyPattern',
  'StopPointInJourneyPattern',
  'ServiceJourney',
  'TimetabledPassingTime',
]);

/** One of these elements, with the texts and references found in it. */
interface XmlRecord {
  type: string;
  id: string;
  order: number;
  fields: Map<string, string>;
  dayTypes: string[];
  children: XmlRecord[];
}

interface Point {
  order: number;
  stop: Stop;
  canBoard: boolean;
  canAlight: boolean;
}

/**
 * Reads a NeTEx file piece by piece: Trenitalia's has more than 300 MB. An element must come after those it refers to,
 * as in the files we know. Otherwise this fails, so that a change of format is noticed.
 */
export async function parseNetex(
  pieces: AsyncIterable<Uint8Array>,
  describeStop: (code: string, name: string) => { name: string; uic?: string },
): Promise<Journey[]> {
  const periods = new Map<string, DayPeriod>();
  const daysOfType = new Map<string, DayPeriod[]>();
  const lines = new Map<string, Line>();
  const stops = new Map<string, Stop>();
  const patterns = new Map<string, { line: Line; points: Map<string, Point> }>();
  const journeys: Journey[] = [];

  function add(record: XmlRecord, parent: XmlRecord | undefined) {
    const { id } = record;
    switch (record.type) {
      case 'UicOperatingPeriod':
        periods.set(id, { from: field(record, 'FromDate').slice(0, 10), bits: field(record, 'ValidDayBits') });
        break;
      case 'DayTypeAssignment': {
        const period = get(periods, field(record, 'OperatingPeriodRef'));
        for (const type of record.dayTypes) daysOfType.set(type, [...(daysOfType.get(type) ?? []), period]);
        break;
      }
      case 'Line':
        lines.set(id, { name: field(record, 'Name'), mode: field(record, 'TransportMode') });
        break;
      case 'ScheduledStopPoint': {
        const code = field(record, 'PublicCode');
        stops.set(id, {
          code,
          ...describeStop(code, field(record, 'Name')),
          position: [Number(field(record, 'Longitude')), Number(field(record, 'Latitude'))],
        });
        break;
      }
      case 'ServiceJourneyPattern': {
        const points = new Map<string, Point>();
        for (const point of record.children) {
          points.set(point.id, {
            order: point.order,
            stop: get(stops, field(point, 'ScheduledStopPointRef')),
            canBoard: point.fields.get('ForBoarding') !== 'false',
            canAlight: point.fields.get('ForAlighting') !== 'false',
          });
        }
        patterns.set(id, { line: get(lines, field(record, 'LineRef')), points });
        break;
      }
      case 'ServiceJourney': {
        const { line, points } = get(patterns, field(record, 'ServiceJourneyPatternRef'));
        const calls = record.children
          .map((time) => ({ time, point: get(points, field(time, 'StopPointInJourneyPatternRef')) }))
          // Italo often stores them in another order.
          .sort((a, b) => a.point.order - b.point.order)
          .map(({ time, point }) => toCall(time, point));
        const days = record.dayTypes.flatMap((type) => get(daysOfType, type));
        // A copy of the id: the original would keep the whole piece of the file it was cut from in memory.
        journeys.push({ id: Buffer.from(id).toString(), name: field(record, 'Name'), line, days, calls });
        break;
      }
      default:
        parent?.children.push(record);
    }
  }

  // The records being read: a journey and, inside, one of its times.
  const open: XmlRecord[] = [];
  let text = '';
  const addText = (piece: string) => {
    if (open.length > 0) text += piece;
  };
  const parser = new SaxesParser<{ position: false; xmlns: false }>({ position: false, xmlns: false });
  parser.on('error', (error) => {
    throw error;
  });
  parser.on('opentag', ({ name, attributes }) => {
    text = '';
    if (RECORDS.has(name)) {
      const { id = '', order } = attributes;
      open.push({ type: name, id, order: Number(order), fields: new Map(), dayTypes: [], children: [] });
      return;
    }
    const record = open.at(-1);
    if (!record || attributes.ref === undefined) return;
    if (name === 'DayTypeRef') record.dayTypes.push(attributes.ref);
    else record.fields.set(name, attributes.ref);
  });
  parser.on('text', addText);
  // Trenitalia writes the names that have an apostrophe as <![CDATA[FAGARE']]>.
  parser.on('cdata', addText);
  parser.on('closetag', ({ name }) => {
    const record = open.at(-1);
    if (!record) return;
    if (name === record.type) {
      open.pop();
      add(record, open.at(-1));
    } else if (!record.fields.has(name)) {
      record.fields.set(name, text.trim());
    }
    text = '';
  });

  const decoder = new TextDecoder();
  for await (const piece of pieces) parser.write(decoder.decode(piece, { stream: true }));
  parser.close();
  return journeys;
}

function field({ type, id, fields }: XmlRecord, name: string): string {
  const value = fields.get(name);
  if (!value) throw new Error(`${type} "${id}" has no ${name}`);
  return value;
}

function get<Value>(map: Map<string, Value>, id: string): Value {
  const value = map.get(id);
  if (value === undefined) throw new Error(`The timetable uses "${id}" before describing it`);
  return value;
}

function toCall({ fields }: XmlRecord, { stop, canBoard, canAlight }: Point): JourneyCall {
  const seconds = (name: 'Arrival' | 'Departure') => {
    const time = fields.get(`${name}Time`);
    if (!time) return undefined;
    const [hours = 0, minutes = 0, rest = 0] = time.split(':').map(Number);
    const days = Number(fields.get(`${name}DayOffset`) ?? 0);
    return ((days * 24 + hours) * 60 + minutes) * 60 + rest;
  };
  const arrival = seconds('Arrival');
  const departure = seconds('Departure');
  return {
    stop,
    ...(arrival !== undefined && { arrival }),
    ...(departure !== undefined && { departure }),
    canBoard,
    canAlight,
  };
}
