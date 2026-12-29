import type { Timetable } from '../../core/timetable.ts';

// The timetables we read, and what is particular to each. Licences: see docs/in-depth/data-sources.md.

export interface Trip {
  id: string;
  /** What the feed shows to passengers: a destination, or the train number at SNCF. */
  headsign: string;
  shortName: string;
  /** The short name of its route. At Renfe, the kind of train. */
  routeName: string;
  agencyName: string;
  firstStopId: string;
}

export interface Feed {
  /** Also the name of the folder with its copies. See scripts/sources.json. */
  id: string;
  name: string;
  /** Its parts are also in docs/credits.md, the page for viewers. */
  credit: string;
  /** See `TimetableSource`. */
  shortCredit?: string;
  /** For the copies of the Transitous archive, when it did not take them from the same place as we do. */
  archiveCredits?: Timetable['credits'];
  /** See `TimetableSource`. Checked in copies of February to December 2026, see docs/in-depth/data-sources.md. */
  domesticIn: string[];
  internationalIn: string[];
  /** How to call the train. Undefined when it is not a train. */
  describe(trip: Trip): { serviceName: string; operator?: string } | undefined;
  /** The station code of a stop, when the feed has it. */
  uic?(stop: { id: string; code: string }): string | undefined;
}

/** SNCF writes the kind of train in the ids of its stops: "StopPoint:OCETGV INOUI-87686006". */
const SNCF_KINDS: Record<string, string> = {
  INTERCITES: 'Intercités',
  'INTERCITES de nuit': 'Intercités de nuit',
  Lyria: 'TGV Lyria',
  'Train TER': 'TER',
  TramTrain: 'Tram-train',
};
const SNCF_STOP = /^StopPoint:OCE(.+)-(\d{7})\d$/;

/** Until November 2026 Renfe used other names, with several kinds of regional train. */
const RENFE_KINDS: Record<string, string> = {
  'AVE Euromed': 'Euromed',
  EUROMED: 'Euromed',
  'AVE INT': 'AVE',
  AVANT: 'Avant',
  'AVANT EXP': 'Avant',
  ALVIA: 'Alvia',
  MD: 'Media Distancia',
  REGIONAL: 'Regional',
  'REG.EXP.': 'Regional Exprés',
  PROXIMDAD: 'Proximidad',
  TRENCELTA: 'Tren Celta',
  CERCANIAS: 'Cercanías',
};
const RENFE_PORTUGAL = new Set(['22402', '94021', '94033', '94346', '96122']);

/**
 * Trenitalia France has no station codes, and the position is enough for its other stops. Until December 2026 it put
 * these two at the station in town, on another line.
 */
const TRENITALIA_TGV_STATIONS: Record<string, string> = {
  10015: '8731901', // Aix-en-Provence TGV
  10016: '8731896', // Avignon TGV
};

/** Both Renfe feeds have the same format. */
const RENFE: Pick<Feed, 'describe' | 'uic'> = {
  // Train numbers are filled up with zeros: "03142".
  describe: ({ routeName, shortName }) =>
    routeName === 'Bus'
      ? undefined
      : {
          serviceName: `${RENFE_KINDS[routeName] ?? routeName} ${shortName.replace(/^0+/, '')}`.trim(),
          operator: 'Renfe',
        },
  // The ids are the national codes of Spain, except for numbers Renfe made up: 87 for stations in France, 99 for the
  // stops of tourist trains, and those in Portugal. Without a code, the position tells.
  uic: ({ id }) => (/^(87|99)/.test(id) || RENFE_PORTUGAL.has(id) ? undefined : `71${id}`),
};

export const FEEDS: Feed[] = [
  {
    id: 'fr-sncf',
    name: 'SNCF',
    credit: 'SNCF, ODbL, https://transport.data.gouv.fr/datasets/horaires-sncf',
    shortCredit: 'SNCF',
    domesticIn: ['FR'],
    internationalIn: ['BE', 'CH', 'DE', 'ES', 'IT', 'LU'],
    describe({ headsign, agencyName, firstStopId }) {
      const kind = SNCF_STOP.exec(firstStopId)?.[1] ?? 'Train';
      // Coaches. The type of the route does not tell: many coaches are listed on railway routes.
      if (/^(Car|Navette)\b/.test(kind)) return undefined;
      const serviceName = `${SNCF_KINDS[kind] ?? kind} ${headsign}`.trim();
      // Its regional companies have names of their own, such as "SNCF Voyageurs LO".
      if (/^SNCF Voyageurs/i.test(agencyName)) return { serviceName, operator: 'SNCF Voyageurs' };
      return agencyName === 'OCEdefault' ? { serviceName } : { serviceName, operator: agencyName };
    },
    uic: ({ id }) => SNCF_STOP.exec(id)?.[2],
  },
  {
    id: 'fr-trenitalia',
    name: 'Trenitalia France',
    credit:
      'Trenitalia France, Licence Ouverte 2.0, https://transport.data.gouv.fr/datasets/horaires-des-trains-trenitalia-france',
    shortCredit: 'Trenitalia France',
    domesticIn: ['FR'],
    internationalIn: ['IT'],
    // This feed has no train numbers.
    describe: () => ({ serviceName: 'Trenitalia', operator: 'Trenitalia' }),
    uic: ({ id }) => TRENITALIA_TGV_STATIONS[id],
  },
  {
    id: 'eu-eurostar',
    name: 'Eurostar',
    credit:
      'Eurostar, Licence Ouverte 2.0, https://transport.data.gouv.fr/datasets/eurostar-gtfs-plan-de-transport-et-temps-reel',
    shortCredit: 'Eurostar',
    domesticIn: [],
    internationalIn: ['BE', 'DE', 'FR', 'GB', 'NL'],
    describe: ({ shortName }) => ({ serviceName: `Eurostar ${shortName}`.trim(), operator: 'Eurostar' }),
    uic: ({ code }) => code || undefined,
  },
  {
    id: 'es-renfe',
    name: 'Renfe',
    // Renfe asks for the first words.
    credit:
      'Origen de los datos: Renfe Operadora, CC BY 4.0, https://data.renfe.com/dataset/horarios-de-alta-velocidad-larga-distancia-y-media-distancia',
    shortCredit: 'Origen de los datos: Renfe Operadora',
    // The archive took its copies from the Spanish national access point. Its licence asks for the last part: these words,
    // the address of the ministry, and whether the data is raw or processed.
    archiveCredits: {
      credit:
        'Origen de los datos: Renfe Operadora, CC BY 4.0, https://data.renfe.com/dataset/horarios-de-alta-velocidad-larga-distancia-y-media-distancia (copies from the Transitous archive, data processed: Powered by MITRAMS, https://www.transportes.gob.es)',
      shortCredit:
        'Origen de los datos: Renfe Operadora (copies from the Transitous archive, data processed: Powered by MITRAMS, https://www.transportes.gob.es)',
    },
    domesticIn: ['ES'],
    internationalIn: ['FR', 'PT'],
    ...RENFE,
  },
  {
    id: 'eu-renfe-international',
    name: 'Renfe international',
    credit: 'Renfe, Licence Ouverte 2.0, https://transport.data.gouv.fr/datasets/horaires-ave-espagne-france',
    shortCredit: 'Renfe',
    domesticIn: ['ES'],
    internationalIn: ['FR'],
    ...RENFE,
  },
];
