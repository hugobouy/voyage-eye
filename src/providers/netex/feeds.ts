import { distance } from '../../core/distance.ts';
import type { Journey, JourneyCall, Stop } from './parse.ts';

// The timetables we read, and what is particular to each. Licences: see docs/in-depth/data-sources.md.

export interface Train extends Pick<Journey, 'id' | 'days' | 'calls'> {
  serviceName: string;
  /** Taken from an entry that joins two trains. Only useful on days when the train has no entry of its own. */
  isPart?: boolean;
}

export interface Feed {
  /** Also the name of the folder with its copies. See scripts/sources.json. */
  id: string;
  name: string;
  /** Its parts are also in docs/credits.md, the page for viewers. */
  credit: string;
  /** See `TimetableSource`. Checked in copies of February to December 2026, see docs/in-depth/data-sources.md. */
  domesticIn: string[];
  internationalIn: string[];
  operator: string;
  timeZone: string;
  describeStop(code: string, name: string): { name: string; uic?: string };
  /** The trains of an entry: none when it is a coach, two when it is a journey with a change. */
  toTrains(journey: Journey): Train[];
}

/** Trenitalia's kinds of train, as passengers know them. Coaches are left out: "Autobus" and "FrecciaLink". */
const TRENITALIA_KINDS: Record<string, string> = {
  Frecciarossa: 'Frecciarossa',
  Frecciargento: 'Frecciargento',
  Frecciabianca: 'Frecciabianca',
  Intercity: 'Intercity',
  InterCityNotte: 'Intercity Notte',
  Eurocity: 'EuroCity',
  Euronight: 'EuroNight',
  Espresso: 'Espresso',
  Regionale: 'Regionale',
  'Regionale Veloce': 'Regionale Veloce',
  Metropolitano: 'Metropolitano',
  sfm: 'SFM',
};

// No short credit: these files have no clear licence, so the access point and its address are always written.
export const FEEDS: Feed[] = [
  {
    id: 'it-trenitalia',
    name: 'Trenitalia',
    credit:
      'Trenitalia, from the Italian National Access Point (CCISS), https://www.cciss.it/nap/mmtis/public/en/catalog/Dataset/1077621',
    // Its trains between Paris, Lyon and Marseille too.
    domesticIn: ['IT', 'FR'],
    internationalIn: ['AT', 'CH', 'DE'],
    operator: 'Trenitalia',
    timeZone: 'Europe/Rome',
    describeStop: (code, name) => ({
      name: name === name.toUpperCase() ? capitalise(name) : name,
      // 830001700 is Milano Centrale, 8301700 for the other railways.
      ...(/^\d{9}$/.test(code) && { uic: code.slice(0, 2) + code.slice(4) }),
    }),
    toTrains({ id, name, line, days, calls }) {
      const kind = TRENITALIA_KINDS[line.name];
      return kind && line.mode === 'rail' ? [{ id, serviceName: `${kind} ${name}`, days, calls }] : [];
    },
  },
  {
    id: 'it-italo',
    name: 'Italo',
    credit:
      'Italo, from the Italian National Access Point (CCISS), https://www.cciss.it/nap/mmtis/public/en/catalog/Asset/1814124',
    domesticIn: ['IT'],
    internationalIn: [],
    operator: 'Italo',
    timeZone: 'Europe/Rome',
    describeStop: (_, name) => ({ name }),
    toTrains({ id, line, days, calls }) {
      // "9959_#3" is a train. "8971_9916_#1" is a journey with a change, from one train to another.
      const numbers = line.name.replace(/_?#.*/, '').split('_');
      const trains = numbers.filter((number) => !ITALO_COACH.test(number));
      const byTrain = calls.filter(({ stop }) => !isCoachStop(stop));
      const change = trains.length > 1 ? findChange(byTrain) : 0;
      const parts = trains.length > 1 ? [byTrain.slice(0, change + 1), byTrain.slice(change)] : [byTrain];
      return parts.flatMap((part, i) =>
        part.length < 2
          ? []
          : {
              id: `${id}/${trains[i]}`,
              serviceName: `Italo ${trains[i]}`,
              days,
              calls: tidy(part),
              ...(numbers.length > 1 && { isPart: true }),
            },
      );
    },
  },
];

/** The connecting coaches. They are marked as trains, and so are their stops. */
const ITALO_COACH = /^10\d\d$/;
/** Longarone has a railway station, but only the coach to Cortina stops there. */
const isCoachStop = ({ name, code }: Stop) => / BUS$/.test(name) || code === 'LGZ';

/** Italo leaves out one departure in some entries: the train is then said to leave when it arrives. */
function tidy(calls: JourneyCall[]): JourneyCall[] {
  return calls.map(({ arrival, departure, ...call }, i) => ({
    ...call,
    // The other train or coach of the journey arrives and leaves at the ends.
    ...(i > 0 && arrival !== undefined && { arrival }),
    ...(i < calls.length - 1 && { departure: departure ?? arrival }),
  }));
}

/** Where passengers change trains: the stop with the longest wait. */
function findChange(calls: JourneyCall[]): number {
  const waits = calls.slice(1, -1).map(({ stop, arrival = 0, departure }, i) => {
    if (departure !== undefined) return departure - arrival;
    // Without a departure, what is left of the time to the next stop at 40 m/s, about 150 km/h.
    const next = calls[i + 2] as JourneyCall;
    return (next.arrival ?? 0) - arrival - distance(stop.position, next.stop.position) / 40;
  });
  return waits.indexOf(Math.max(...waits)) + 1;
}

/** "ST-MAURICE(CH)" becomes "St-Maurice(Ch)": good enough for the few stops that are not in the station list. */
function capitalise(name: string): string {
  return name.toLowerCase().replace(/(?<!\p{L})\p{L}/gu, (letter) => letter.toUpperCase());
}
