import { expect, test } from 'vitest';
import { parseStations } from './parse.ts';

const COLUMNS =
  'id;name;uic;latitude;longitude;parent_station_id;country;time_zone;is_city;is_main_station;is_suggestable;trenitalia_id;renfe_id;trenord_id;atoc_id;same_as;info:de;info:en'.split(
    ';',
  );

// An ordinary station, except for what a test says.
function csv(...rows: Record<string, string>[]): string {
  const usual = { uic: '87', latitude: '48.5', longitude: '2.25', country: 'FR', time_zone: 'Europe/Paris' };
  const flags = { is_city: 'f', is_suggestable: 't' };
  const lines = rows.map((row) => {
    const cells: Record<string, string> = { ...usual, ...flags, ...row };
    return COLUMNS.map((column) => cells[column] ?? '').join(';');
  });
  return `${[COLUMNS.join(';'), ...lines].join('\n')}\n`;
}
const names = (text: string) => parseStations(text).map(({ station }) => station.name);

test('reads a station', () => {
  expect(parseStations(csv({ id: '7', name: 'Meaux', 'info:en': 'Meaux Town' }))).toEqual([
    {
      station: {
        id: 'trainline:7',
        name: 'Meaux',
        position: [2.25, 48.5],
        timeZone: 'Europe/Paris',
        country: 'FR',
      },
      aliases: ['Meaux Town'],
      uic: '87',
    },
  ]);
});

test('keeps stations with any railway id, even those Trainline does not suggest', () => {
  const text = csv(
    { id: '1', name: 'Meaux', is_suggestable: 'f' },
    { id: '2', name: 'Edinburgh Airport', uic: '', atoc_id: 'EDA', country: 'GB' },
    { id: '3', name: 'Milano Cadorna', uic: '', trenord_id: '1', country: 'IT' },
  );
  expect(names(text)).toEqual(['Meaux', 'Edinburgh Airport', 'Milano Cadorna']);
});

test('makes the UIC code of a Spanish station from its Renfe code when it is missing', () => {
  const text = csv(
    { id: '1', name: 'Gijón-Sanz Crespo', uic: '', renfe_id: '15410', country: 'ES' },
    { id: '2', name: 'Madrid', uic: '', renfe_id: 'MADRI', country: 'ES' },
    { id: '3', name: 'Vire', uic: '', renfe_id: '8700754' },
  );
  expect(parseStations(text).map(({ station, uic }) => [station.name, uic])).toEqual([
    ['Gijón-Sanz Crespo', '7115410'],
  ]);
});

test('leaves out rows that are not usable stations', () => {
  const text = csv(
    { id: '1', name: 'No position', latitude: '', longitude: '' },
    { id: '2', name: 'Bus stop', uic: '' },
    { id: '3', name: 'Copy', same_as: '5' },
    { id: '4', name: 'Oslo', country: 'NO' },
    { id: '5', name: 'Kept' },
  );
  expect(names(text)).toEqual(['Kept']);
});

test('gives the translated names of a city to its stations, and does not offer the city', () => {
  const text = csv(
    { id: '1', name: 'Bruxelles', is_city: 't', 'info:en': 'Brussels', 'info:de': 'Brüssel' },
    { id: '2', name: 'Bruxelles-Midi', parent_station_id: '1', 'info:en': 'Brussels South' },
  );
  const [midi, ...others] = parseStations(text);
  expect(others).toEqual([]);
  expect(midi?.station.name).toBe('Bruxelles-Midi');
  expect(midi?.aliases.toSorted()).toEqual(['Brussels', 'Brussels South', 'Brüssel']);
});

test('offers a city without stations under it, and a station that has others under it', () => {
  const text = csv(
    { id: '1', name: 'Vierzon', is_city: 't' },
    { id: '2', name: 'Genève', country: 'CH', 'info:en': 'Geneva' },
    { id: '3', name: 'Genève-Aéroport', country: 'CH', parent_station_id: '2' },
  );
  expect(names(text)).toEqual(['Vierzon', 'Genève', 'Genève-Aéroport']);
});

test('refuses a file without the expected columns', () => {
  expect(() => parseStations('id;name\n1;Meaux\n')).toThrow('latitude');
});

test('keeps a city that is a station itself', () => {
  const text = csv(
    { id: '1', name: 'Vienne', uic: '', is_city: 't' },
    { id: '2', name: 'Poitiers', is_city: 't', parent_station_id: '1' },
    { id: '3', name: 'Poitiers Gare Routière', parent_station_id: '2' },
    { id: '4', name: 'Girona', is_city: 't' },
    { id: '5', name: 'Girona Airport', uic: '', parent_station_id: '4' },
    { id: '6', name: 'Paris', is_city: 't' },
    { id: '7', name: 'Paris Est', parent_station_id: '6' },
  );
  expect(names(text)).toEqual(['Poitiers', 'Poitiers Gare Routière', 'Girona', 'Paris Est']);
});

test("uses Trenitalia's code for the Italian stations that have no other, but not for its bus stops", () => {
  const italian = { country: 'IT', uic: '' };
  const stations = parseStations(
    csv(
      { id: '1', name: 'Lecce', trenitalia_id: '8311145', ...italian },
      { id: '2', name: 'Lecce Ecotekne', trenitalia_id: '8341259', ...italian },
      { id: '3', name: 'Torino Porta Susa', trenitalia_id: '8300222', country: 'IT', uic: '8300035' },
    ),
  );
  expect(stations.map(({ station, uic, otherUic }) => [station.name, uic, otherUic])).toEqual([
    ['Lecce', '8311145', undefined],
    ['Torino Porta Susa', '8300035', '8300222'],
  ]);
});

test('keeps an Italian city that has the code of its main station', () => {
  const text = csv(
    { id: '1', name: 'Brescia', is_city: 't', uic: '8301717', trenitalia_id: '8301717', country: 'IT' },
    { id: '2', name: 'Brescia Borgo San Giovanni', parent_station_id: '1', country: 'IT' },
    { id: '3', name: 'Roma', is_city: 't', uic: '', trenitalia_id: '8308349', country: 'IT' },
    { id: '4', name: 'Roma Termini', parent_station_id: '3', country: 'IT' },
  );
  expect(names(text)).toEqual(['Brescia', 'Brescia Borgo San Giovanni', 'Roma Termini']);
});

test('corrects the stations that the list puts in the wrong place', () => {
  const spanish = { country: 'ES', uic: '', time_zone: 'Europe/Madrid' };
  const [almeria, heras] = parseStations(
    csv(
      { id: '6606', name: 'Almería', latitude: '36.883792', longitude: '-2.435914', ...spanish, renfe_id: '56312' },
      { id: '24025', name: 'Las Heras', latitude: '40.745604', longitude: '-4.057599', ...spanish, renfe_id: '05661' },
    ),
  );
  expect(almeria?.station).toMatchObject({ name: 'Almería', position: [-2.4547, 36.835] });
  expect(heras).toMatchObject({ station: { name: 'Heras', position: [-3.7666, 43.401] }, uic: '7105661' });
});

test('knows the main stations, and names that the list does not have', () => {
  const [charles, blancarde, waverley, atocha] = parseStations(
    csv(
      { id: '1', name: 'Marseille St-Charles', is_main_station: 't' },
      { id: '2', name: 'Marseille Blancarde', is_main_station: 'f' },
      { id: '8225', name: 'Edinburgh Waverley' },
      { id: '6667', name: 'Madrid Atocha' },
    ),
  );
  expect([charles, blancarde, waverley].map((each) => each?.isMain)).toEqual([true, undefined, true]);
  expect(atocha?.aliases).toEqual(['Madrid Puerta de Atocha']);
});
