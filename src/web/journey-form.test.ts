import { describe, expect, it } from 'vitest';
import type { Station } from '../core/api.ts';
import { type Leg, MODES } from '../core/journey.ts';
import {
  addStop,
  changeMode,
  emptyForm,
  errorsFromServer,
  firstWrongField,
  formAfter,
  formOf,
  type JourneyForm,
  moveStop,
  removeStop,
  stationForText,
  stationLabel,
  stationText,
  toNewLeg,
  trainFormAfter,
  trainFormOf,
  updateStation,
  validate,
} from './journey-form.ts';
import { MODE_TEXTS } from './mode-text.ts';

function station(id: string, name = id): Station {
  return { id, name, country: 'FR', position: [2, 48], timeZone: 'Europe/Paris' };
}

const lensFrance = station('fr', 'Lens');
const lensBelgium: Station = { ...station('be', 'Lens'), country: 'BE' };
const TODAY = '2026-12-27';

/** A complete form through the given stations. */
function formThrough(...names: string[]): JourneyForm {
  let form: JourneyForm = { ...emptyForm(), serviceDate: '2025-11-03', serviceName: 'TGV INOUI 6607' };
  while (form.stations.length < names.length) form = addStop(form).form;
  names.forEach((name, index) => {
    form = updateStation(form, keyAt(form, index), { text: name, station: station(name) });
  });
  return form;
}

function keyAt(form: JourneyForm, index: number): string {
  const entry = form.stations[index];
  if (!entry) throw new Error(`No station at ${index}`);
  return entry.key;
}

it.each(MODES)('says what to write when the name of the %s is not known', (mode) => {
  const { label, serviceHelp, serviceMissing } = MODE_TEXTS[mode];
  expect(serviceHelp).toContain(`write ${label}.`);
  expect(serviceMissing).toContain(`or just “${label}”.`);
});

const names = (form: JourneyForm) => form.stations.map((entry) => entry.text);

describe('stops', () => {
  it('adds a stop just before the arrival', () => {
    const { form, key } = addStop(formThrough('Paris', 'Dijon', 'Lyon'));
    expect(names(form)).toEqual(['Paris', 'Dijon', '', 'Lyon']);
    expect(keyAt(form, 2)).toBe(key);
  });

  it('moves a stop, and keeps departure and arrival in place', () => {
    const form = formThrough('Paris', 'Dijon', 'Mâcon', 'Lyon');
    expect(names(moveStop(form, 1, 1))).toEqual(['Paris', 'Mâcon', 'Dijon', 'Lyon']);
    expect(names(moveStop(form, 2, -1))).toEqual(['Paris', 'Mâcon', 'Dijon', 'Lyon']);
    expect(moveStop(form, 1, -1)).toBe(form);
    expect(moveStop(form, 2, 1)).toBe(form);
    expect(moveStop(form, 0, 1)).toBe(form);
  });

  it('removes a stop, never the departure or the arrival', () => {
    const form = formThrough('Paris', 'Dijon', 'Lyon');
    expect(names(removeStop(form, 1))).toEqual(['Paris', 'Lyon']);
    expect(removeStop(form, 0)).toBe(form);
    expect(removeStop(form, 2)).toBe(form);
  });
});

describe('station that goes with a text', () => {
  it('keeps the chosen station until its text is changed', () => {
    expect(stationForText('Lens, Belgium', lensBelgium, [lensFrance, lensBelgium])).toBe(lensBelgium);
    expect(stationForText('Lens, Belgiu', lensBelgium, [lensFrance, lensBelgium])).toBeNull();
  });

  it('does not guess from a name shared by two countries', () => {
    expect(stationForText('Lens', null, [lensFrance, lensBelgium])).toBeNull();
    expect(stationForText('Lens, Belgium', null, [lensFrance, lensBelgium])).toBe(lensBelgium);
    expect(stationText(lensFrance)).not.toBe(stationText(lensBelgium));
  });
});

describe('validation', () => {
  it('accepts a complete form', () => {
    expect(validate(formThrough('Paris', 'Dijon', 'Lyon'), TODAY)).toEqual({});
  });

  it('asks for everything but the operator, and starts with the first field', () => {
    const form = emptyForm();
    const errors = validate(form, TODAY);
    expect(Object.keys(errors)).toEqual(['serviceDate', 'serviceName', keyAt(form, 0), keyAt(form, 1)]);
    expect(firstWrongField(form, errors)).toBe('serviceDate');
  });

  it('reports a text typed without choosing a station', () => {
    const form = formThrough('Paris', 'Lyon');
    const key = keyAt(form, 1);
    expect(validate(updateStation(form, key, { text: 'Lyo', station: null }), TODAY)[key]).toContain('“Lyo”');
  });

  it('reports a stop left empty, and the same station twice in a row', () => {
    const { form, key } = addStop(formThrough('Paris', 'Lyon'));
    expect(validate(form, TODAY)[key]).toContain('remove this stop');

    const twice = formThrough('Paris', 'Paris', 'Lyon');
    expect(Object.keys(validate(twice, TODAY))).toEqual([keyAt(twice, 1)]);
    expect(validate(formThrough('Paris', 'Lyon', 'Paris'), TODAY)).toEqual({});
  });

  it('notices a year typed only in part', () => {
    expect(validate({ ...formThrough('Paris', 'Lyon'), serviceDate: '0025-11-03' }, TODAY).serviceDate).toBeDefined();
    expect(validate({ ...formThrough('Paris', 'Lyon'), serviceDate: '2062-05-01' }, TODAY).serviceDate).toBeDefined();
    expect(validate({ ...formThrough('Paris', 'Lyon'), serviceDate: TODAY }, TODAY)).toEqual({});
  });
});

describe('type of transport', () => {
  it('is a train at first, and is sent with the journey', () => {
    expect(emptyForm().mode).toBe('rail');
    expect(toNewLeg(changeMode(formThrough('Paris', 'Lyon'), 'bus')).mode).toBe('bus');
  });

  it('empties the ports when the journey is no longer by ferry', () => {
    const ferry = changeMode(formThrough('Holyhead', 'port:Q1'), 'ferry');
    expect(names(ferry)).toEqual(['Holyhead', 'port:Q1']);
    const bus = changeMode(ferry, 'bus');
    expect(names(bus)).toEqual(['Holyhead', '']);
    // A new key makes a new field: the old one would go on showing the port.
    expect(keyAt(bus, 0)).toBe(keyAt(ferry, 0));
    expect(keyAt(bus, 1)).not.toBe(keyAt(ferry, 1));
  });

  it('changes the words of the form', () => {
    const form = changeMode(emptyForm(), 'ferry');
    const errors = validate(form, TODAY);
    expect(stationLabel(form, 0, form.mode)).toBe('Departure port');
    expect(errors.serviceName).toContain('Ulysses');
    expect(errors[keyAt(form, 0)]).toBe('Choose a port.');
  });
});

describe('request', () => {
  it('sends the stations in travel order, and no empty operator', () => {
    const form = { ...formThrough('Paris', 'Dijon', 'Lyon'), serviceName: ' TGV INOUI 6607 ', operator: ' ' };
    expect(toNewLeg(form)).toEqual({
      mode: 'rail',
      serviceDate: '2025-11-03',
      serviceName: 'TGV INOUI 6607',
      stationIds: ['Paris', 'Dijon', 'Lyon'],
    });
    expect(toNewLeg({ ...form, operator: ' SNCF ' }).operator).toBe('SNCF');
  });

  it('puts the field refused by the server on the form', () => {
    const form = formThrough('Paris', 'Dijon', 'Lyon');
    expect(Object.keys(errorsFromServer(form, 'serviceDate'))).toEqual(['serviceDate']);
    expect(Object.keys(errorsFromServer(form, 'stationIds'))).toEqual([keyAt(form, 0)]);
    expect(Object.keys(errorsFromServer(form, 'stationIds[2]'))).toEqual([keyAt(form, 2)]);
    expect(errorsFromServer(form, 'somethingElse')).toEqual({});
    expect(errorsFromServer(form, undefined)).toEqual({});
  });
});

describe('forms filled in from a saved leg', () => {
  /** Saved stations have no country. */
  const saved = (id: string, name: string) => ({
    id,
    name,
    position: [2, 48] as [number, number],
    timeZone: 'Europe/Paris',
  });
  const leg: Leg = {
    mode: 'rail',
    operator: 'SNCF',
    serviceName: 'TGV INOUI 6607',
    serviceDate: '2025-11-03',
    calls: [
      { station: saved('a', 'Paris') },
      { station: saved('b', 'Dijon') },
      { station: saved('c', 'Lyon'), arrival: '2025-11-04T00:12:00+01:00' },
    ],
    provenance: { kind: 'manual', sourceId: 'manual' },
  };
  const ferry: Leg = {
    ...leg,
    mode: 'ferry',
    calls: [{ station: saved('a', 'Paris') }, { station: saved('port:1', 'Port') }],
  };

  it('has everything of the leg to change, ready to be saved again', () => {
    const form = formOf(leg);
    expect(names(form)).toEqual(['Paris', 'Dijon', 'Lyon']);
    expect(validate(form, TODAY)).toEqual({});
    expect(toNewLeg(form)).toEqual({
      mode: 'rail',
      operator: 'SNCF',
      serviceName: 'TGV INOUI 6607',
      serviceDate: '2025-11-03',
      stationIds: ['a', 'b', 'c'],
    });
    expect(names(formOf(ferry))).toEqual(['Paris', 'Port']);
  });

  it('keeps a saved station chosen until its text is changed', () => {
    const [entry] = formOf(leg).stations;
    if (!entry) throw new Error('No station');
    expect(stationForText('Paris', entry.station, [])).toBe(entry.station);
    expect(stationForText('Pari', entry.station, [])).toBeNull();
  });

  it('starts the next leg where and when this one ends', () => {
    expect(formAfter(leg)).toMatchObject({ mode: 'rail', serviceName: '', operator: '', serviceDate: '2025-11-04' });
    expect(names(formAfter(leg))).toEqual(['Lyon', '']);
    expect(trainFormAfter(leg).stations.map(({ station }) => station?.id)).toEqual(['c', undefined]);
    // Without times, the day it left is all we know.
    expect(formAfter(ferry).serviceDate).toBe('2025-11-03');
  });

  it('searches between the ends of the leg, and never from a port', () => {
    expect(trainFormOf(leg)).toMatchObject({
      serviceDate: '2025-11-03',
      stations: [{ text: 'Paris' }, { text: 'Lyon' }],
    });
    expect(trainFormOf(ferry).stations.map(({ text }) => text)).toEqual(['Paris', '']);
    expect(names(formAfter(ferry))).toEqual(['', '']);
  });
});
