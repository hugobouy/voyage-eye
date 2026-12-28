import type { Mode } from '../core/journey.ts';

interface ModeText {
  label: string;
  /** What the traveller took: the label of its field, its help, and the message when it is empty. */
  serviceLabel: string;
  serviceHelp: string;
  serviceMissing: string;
  operatorHelp: string;
  /** The list of places, and how the first and the last are called. */
  places: string;
  place: string;
  placesHelp: string;
  /** What the search finds. */
  searched: string;
  notFound: string;
}

/** The words that change with the type of transport. */
export const MODE_TEXTS: Record<Mode, ModeText> = {
  rail: {
    label: 'Train',
    serviceLabel: 'Train',
    serviceHelp: 'Type and number, for example TGV INOUI 6607. If you do not know them, write Train.',
    serviceMissing: 'Enter the train, for example “TGV INOUI 6607”, or just “Train”.',
    operatorHelp: 'The company that ran the train, for example SNCF Voyageurs',
    places: 'Stations',
    place: 'station',
    placesHelp:
      'In travel order. Adding the stops in between helps to draw the right line on the map. No times are needed.',
    searched: 'station',
    notFound: 'No station found with this name.',
  },
  ferry: {
    label: 'Ferry',
    serviceLabel: 'Ferry name or number',
    serviceHelp: 'The ship or the sailing, for example Ulysses. If you do not know it, write Ferry.',
    serviceMissing: 'Enter the ship or the sailing, for example “Ulysses”, or just “Ferry”.',
    operatorHelp: 'The company that ran the ferry, for example Irish Ferries',
    places: 'Ports',
    place: 'port',
    placesHelp: 'In travel order. If a port is not listed, choose the nearest railway station. No times are needed.',
    searched: 'port',
    notFound: 'No port or station found with this name.',
  },
  bus: {
    label: 'Bus',
    serviceLabel: 'Bus line',
    serviceHelp: 'Its number or name, for example Citylink 919. If you do not know it, write Bus.',
    serviceMissing: 'Enter the bus line, for example “Citylink 919”, or just “Bus”.',
    operatorHelp: 'The company that ran the bus, for example Scottish Citylink',
    places: 'Stops',
    place: 'stop',
    placesHelp: 'In travel order. Bus stops are not listed: choose the nearest railway station. No times are needed.',
    searched: 'station',
    notFound: 'No station found with this name.',
  },
};
