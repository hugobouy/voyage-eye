import type { NewLeg, Station } from '../core/api.ts';
import type { Leg, Mode, StationRef } from '../core/journey.ts';
import { isPort } from '../core/station-list.ts';
import { endDate } from './journey-text.ts';
import { MODE_TEXTS } from './mode-text.ts';

// What the forms to add or change a leg hold and how they change. No React here, so that it can be tested alone.

/** A station of a saved leg has no country: only those found in the list do. */
export type KnownStation = StationRef & Partial<Pick<Station, 'country'>>;

export interface StationEntry {
  /** Stays the same when the entry moves. Also the id of its field on the page. */
  key: string;
  /** What is written in the field. */
  text: string;
  /** Null until a station is chosen from the list. */
  station: KnownStation | null;
}

/** What the form "Find a train" holds. */
export interface TrainForm {
  serviceDate: string;
  /** In travel order. The first is the departure, the last the arrival. */
  stations: StationEntry[];
}

export interface JourneyForm extends TrainForm {
  mode: Mode;
  serviceName: string;
  operator: string;
}

/** Message for each wrong field. Fields are named "serviceDate", "serviceName", "operator" or a station key. */
export type FormErrors = Record<string, string>;

/** The first railway to carry passengers with steam locomotives opened in 1825. */
const EARLIEST_DATE = '1825-01-01';

/** The server refuses more. */
export const MAX_TEXT = 100;
const MAX_STATIONS = 100;

const countryNames = new Intl.DisplayNames('en', { type: 'region', fallback: 'code' });

export function countryName(country: string): string {
  return countryNames.of(country) ?? country;
}

/**
 * What the field shows for a station. Carbon recognises stations by this text, so it must tell apart those that
 * share a name, such as Lens in France and in Belgium.
 */
export function stationText({ name, country }: KnownStation): string {
  return country ? `${name}, ${countryName(country)}` : name;
}

let entryCount = 0;

function newEntry(station: KnownStation | null = null): StationEntry {
  entryCount += 1;
  return { key: `station-${entryCount}`, text: station ? stationText(station) : '', station };
}

export function emptyTrainForm(): TrainForm {
  return { serviceDate: '', stations: [newEntry(), newEntry()] };
}

export function emptyForm(): JourneyForm {
  return { ...emptyTrainForm(), mode: 'rail', serviceName: '', operator: '' };
}

/** To enter by hand what comes after this leg: its date and its last station are filled in. */
export function formAfter(leg: Leg): JourneyForm {
  const form = emptyForm();
  const filled = { ...form, serviceDate: endDate(leg), stations: [endOf(leg), newEntry()] };
  return changeMode(filled, form.mode);
}

/** To find the train that comes after this leg. */
export function trainFormAfter(leg: Leg): TrainForm {
  const { serviceDate, stations } = formAfter(leg);
  return { serviceDate, stations };
}

/** To change a leg by hand. */
export function formOf({ mode, serviceDate, serviceName, operator = '', calls }: Leg): JourneyForm {
  return { mode, serviceDate, serviceName, operator, stations: calls.map(({ station }) => newEntry(station)) };
}

/** To replace a leg by a train between the same stations. */
export function trainFormOf(leg: Leg): TrainForm {
  const ends = leg.calls.filter((_, index) => index === 0 || index === leg.calls.length - 1);
  const { serviceDate, stations } = changeMode(formOf({ ...leg, calls: ends }), 'rail');
  return { serviceDate, stations };
}

function endOf({ calls }: Leg): StationEntry {
  return newEntry(calls.at(-1)?.station);
}

/** Only ferries stop at ports: for another type of transport, the ports already chosen become empty fields. */
export function changeMode(form: JourneyForm, mode: Mode): JourneyForm {
  const stations = form.stations.map((entry) =>
    mode !== 'ferry' && entry.station && isPort(entry.station) ? newEntry() : entry,
  );
  return { ...form, mode, stations };
}

export function canAddStop(form: JourneyForm): boolean {
  return form.stations.length < MAX_STATIONS;
}

/** Adds an empty stop just before the arrival. */
export function addStop(form: JourneyForm): { form: JourneyForm; key: string } {
  const entry = newEntry();
  return { form: { ...form, stations: form.stations.toSpliced(-1, 0, entry) }, key: entry.key };
}

function isStop(form: TrainForm, index: number): boolean {
  return index > 0 && index < form.stations.length - 1;
}

export function canMoveStop(form: JourneyForm, index: number, by: -1 | 1): boolean {
  return isStop(form, index) && isStop(form, index + by);
}

/** Stops move among themselves: the departure and the arrival keep their place. */
export function moveStop(form: JourneyForm, index: number, by: -1 | 1): JourneyForm {
  const entry = form.stations[index];
  if (!entry || !canMoveStop(form, index, by)) return form;
  return { ...form, stations: form.stations.toSpliced(index, 1).toSpliced(index + by, 0, entry) };
}

export function removeStop(form: JourneyForm, index: number): JourneyForm {
  return isStop(form, index) ? { ...form, stations: form.stations.toSpliced(index, 1) } : form;
}

export function updateStation<Form extends TrainForm>(
  form: Form,
  key: string,
  change: Omit<StationEntry, 'key'>,
): Form {
  return { ...form, stations: form.stations.map((entry) => (entry.key === key ? { key, ...change } : entry)) };
}

/**
 * The station that goes with a text: the one already chosen, or one found with exactly this text. A name alone is
 * not enough. The few stations that share both name and country are practically at the same place.
 */
export function stationForText(text: string, chosen: KnownStation | null, found: Station[]): KnownStation | null {
  if (chosen && stationText(chosen) === text) return chosen;
  return found.find((station) => stationText(station) === text) ?? null;
}

export function stationLabel(form: TrainForm, index: number, mode: Mode = 'rail'): string {
  const { place } = MODE_TEXTS[mode];
  if (index === 0) return `Departure ${place}`;
  if (index === form.stations.length - 1) return `Arrival ${place}`;
  return `Stop ${index}`;
}

function stationError(form: TrainForm, index: number, mode: Mode): string | undefined {
  const entry = form.stations[index];
  if (!entry) return undefined;
  const { place, searched } = MODE_TEXTS[mode];
  if (!entry.station) {
    const text = entry.text.trim();
    if (text) return `“${text}” is not linked to a ${searched} yet. Choose one from the list.`;
    return isStop(form, index) ? `Choose a ${searched}, or remove this stop.` : `Choose a ${searched}.`;
  }
  if (entry.station.id === form.stations[index - 1]?.station?.id) return `This is the same ${place} as the one before.`;
  return undefined;
}

/** The date and the stations. `today` as YYYY-MM-DD. */
export function validateTrainForm(form: TrainForm, today: string, mode: Mode = 'rail'): FormErrors {
  const errors: FormErrors = {};
  if (!form.serviceDate) errors.serviceDate = 'Enter the complete date of departure.';
  else if (form.serviceDate < EARLIEST_DATE) errors.serviceDate = 'Check the year.';
  else if (form.serviceDate > today) errors.serviceDate = 'This date is in the future. Enter a past journey.';
  form.stations.forEach((entry, index) => {
    const error = stationError(form, index, mode);
    if (error) errors[entry.key] = error;
  });
  return errors;
}

export function validate(form: JourneyForm, today: string): FormErrors {
  const { serviceDate, ...stations } = validateTrainForm(form, today, form.mode);
  return {
    ...(serviceDate && { serviceDate }),
    ...(!form.serviceName.trim() && { serviceName: MODE_TEXTS[form.mode].serviceMissing }),
    ...stations,
  };
}

/** The wrong field that comes first on the page. */
export function firstWrongField(form: TrainForm, errors: FormErrors): string | undefined {
  const fields = ['serviceDate', 'serviceName', 'operator', ...form.stations.map((entry) => entry.key)];
  return fields.find((field) => errors[field]);
}

/** Only for a form that `validate` accepts. */
export function toNewLeg(form: JourneyForm): NewLeg & { mode: Mode } {
  const operator = form.operator.trim();
  return {
    mode: form.mode,
    serviceDate: form.serviceDate,
    serviceName: form.serviceName.trim(),
    ...(operator && { operator }),
    stationIds: form.stations.flatMap((entry) => entry.station?.id ?? []),
  };
}

/** Puts the field named by the server's "invalid-request" on the form. Empty when the form has no such field. */
export function errorsFromServer(form: JourneyForm, field: string | undefined): FormErrors {
  switch (field) {
    case 'serviceDate':
      return { serviceDate: 'This date was not accepted. Check it.' };
    case 'serviceName':
      return { serviceName: 'This name was not accepted. Check it.' };
    case 'operator':
      return { operator: 'This operator was not accepted. Check it.' };
  }
  // "stationIds", or one of them: "stationIds[2]", "stationIds.2".
  const position = field?.match(/^stationIds(?:\D+(\d+)\D*)?$/);
  if (!position) return {};
  const entry = form.stations[Number(position[1] ?? 0)];
  if (!entry) return {};
  const { place, places } = MODE_TEXTS[form.mode];
  const message = position[1]
    ? `This ${place} was not accepted. Choose it again.`
    : `These ${places.toLowerCase()} were not accepted. Check each of them, starting here.`;
  return { [entry.key]: message };
}
