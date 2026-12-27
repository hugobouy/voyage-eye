import { expect, test } from 'vitest';
import { FEEDS, type Feed } from './feeds.ts';
import type { JourneyCall } from './parse.ts';

const feed = (id: string) => FEEDS.find((each) => each.id === id) as Feed;
const trenitalia = feed('it-trenitalia');
const italo = feed('it-italo');

const minutes = (time: string) => {
  const [hours = 0, rest = 0] = time.split(':').map(Number);
  return (hours * 60 + rest) * 60;
};
/** A stop, its arrival and its departure: "-" when there is none. */
const call = (name: string, arrival: string, departure: string, longitude = 12): JourneyCall => ({
  stop: { code: name, name, position: [longitude, 42] },
  ...(arrival !== '-' && { arrival: minutes(arrival) }),
  ...(departure !== '-' && { departure: minutes(departure) }),
  canBoard: true,
  canAlight: true,
});
const journey = (line: string, calls: JourneyCall[], mode = 'rail') => ({
  id: 'J',
  name: '9544',
  line: { name: line, mode },
  days: [],
  calls,
});
const run = [call('A', '-', '09:00'), call('B', '10:00', '-')];
const summary = (line: string, calls: JourneyCall[]) =>
  italo
    .toTrains(journey(line, calls))
    .map(({ serviceName, calls }) => [serviceName, calls.map(({ stop }) => stop.name)]);

test('names the trains of Trenitalia as passengers do, and leaves out its coaches', () => {
  const nameOf = (line: string, mode?: string) => trenitalia.toTrains(journey(line, run, mode))[0]?.serviceName;
  expect(nameOf('Frecciarossa')).toBe('Frecciarossa 9544');
  expect(nameOf('InterCityNotte')).toBe('Intercity Notte 9544');
  expect(nameOf('Autobus', 'bus')).toBeUndefined();
  expect(nameOf('FrecciaLink')).toBeUndefined();
});

test('reads the European code in the codes of Trenitalia', () => {
  expect(trenitalia.describeStop('830001700', 'MILANO CENTRALE')).toEqual({ name: 'Milano Centrale', uic: '8301700' });
  expect(trenitalia.describeStop('850005000', "Sant'Eurosia")).toEqual({ name: "Sant'Eurosia", uic: '8505000' });
});

test('finds the number of an Italo train', () => {
  expect(summary('9907_#2', run)).toEqual([['Italo 9907', ['A', 'B']]]);
});

test('separates the two trains of a journey with a change', () => {
  const calls = [
    call('Udine', '-', '07:16'),
    call('Mestre', '08:55', '09:09'),
    call('Milano', '11:26', '12:29'),
    call('Torino', '13:30', '-'),
  ];
  expect(summary('8971_9916_#1', calls)).toEqual([
    ['Italo 8971', ['Udine', 'Mestre', 'Milano']],
    ['Italo 9916', ['Milano', 'Torino']],
  ]);
  const [first, second] = italo.toTrains(journey('8971_9916_#1', calls));
  expect(first?.calls.at(-1)?.departure).toBeUndefined();
  expect(second?.calls[0]?.arrival).toBeUndefined();
  expect(first?.isPart).toBe(true);
});

test('finds the change when its departure is missing', () => {
  const calls = [
    call('Trieste', '-', '08:02'),
    call('Mestre', '09:55', '10:17'),
    call('Bologna', '11:39', '-'),
    call('Reggio', '13:28', '13:30', 12.7),
    call('Milano', '14:21', '-', 13.7),
  ];
  expect(summary('8902_9924_#3', calls)).toEqual([
    ['Italo 8902', ['Trieste', 'Mestre', 'Bologna']],
    ['Italo 9924', ['Bologna', 'Reggio', 'Milano']],
  ]);
});

test('leaves out the coach before or after an Italo train', () => {
  const coach = [call('Sorrento BUS', '-', '11:40'), call('Ercolano BUS', '13:14', '13:15')];
  const train = [
    call('Napoli Afragola', '13:55', '14:50'),
    call('Roma', '15:45', '16:00'),
    call('Milano', '19:16', '-'),
  ];
  expect(summary('1012_9950_#1', [...coach, ...train])).toEqual([
    ['Italo 9950', ['Napoli Afragola', 'Roma', 'Milano']],
  ]);
  // The coach goes straight to the only stop of the train.
  expect(summary('1014_9962_#1', [...coach, call('Milano', '24:21', '-')])).toEqual([]);

  // Only the coach stops at this railway station.
  const longarone = call('Longarone-Zoldo', '11:40', '11:45');
  longarone.stop.code = 'LGZ';
  const cortina = [
    call('Roma', '-', '05:50'),
    call('Mestre', '09:42', '10:20'),
    longarone,
    call('Cortina BUS', '13:10', '-'),
  ];
  expect(summary('8900_1060_#2', cortina)).toEqual([['Italo 8900', ['Roma', 'Mestre']]]);
});

test('lets passengers board at a stop without a departure time', () => {
  const [train] = italo.toTrains(
    journey('8907_#2', [call('Bologna', '-', '10:42'), call('Firenze', '11:20', '-'), call('Roma', '13:09', '-')]),
  );
  expect(train?.calls[1]?.departure).toBe(minutes('11:20'));
});
