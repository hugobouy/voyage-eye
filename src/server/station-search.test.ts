import { expect, test } from 'vitest';
import { createStationSearch } from './station-search.ts';

function searchIn(...names: (string | [name: string, ...aliases: string[]])[]) {
  const search = createStationSearch(
    names.map((entry, i) => {
      const [name, ...aliases] = typeof entry === 'string' ? [entry] : entry;
      // A star marks a main station.
      const station = { id: `${i}`, name: name.replace('*', ''), position: [0, 0] as [number, number] };
      return {
        station: { ...station, timeZone: 'Europe/Paris', country: 'FR' },
        aliases,
        isMain: name.startsWith('*'),
      };
    }),
  );
  return (query: string) => search(query).map((station) => station.name);
}

test('every typed word must start a word of the name', () => {
  const search = searchIn('Marseille St-Charles', 'Marseille Blancarde', 'Paris Gare du Nord');
  expect(search('mars st ch')).toEqual(['Marseille St-Charles']);
  expect(search('nord paris')).toEqual(['Paris Gare du Nord']);
  expect(search('paris sud')).toEqual([]);
  expect(search('eille')).toEqual([]);
});

test('ignores case, accents and punctuation', () => {
  const search = searchIn('Köln Hbf', 'Lille-Europe', "L'Aquila", 'Genève', 'Gare – Nord', 'Gießen');
  expect(search('koln hbf')).toEqual(['Köln Hbf']);
  expect(search('KÖLN')).toEqual(['Köln Hbf']);
  expect(search('lille europe')).toEqual(['Lille-Europe']);
  expect(search('l’aquila')).toEqual(["L'Aquila"]);
  expect(search('geneve')).toEqual(['Genève']);
  expect(search('gare-nord')).toEqual(['Gare – Nord']);
  expect(search('giessen')).toEqual(['Gießen']);
});

test('saint, sainte, st and ste are the same word, and st still begins others', () => {
  const search = searchIn('London St Pancras', 'Saint-Malo', 'Ste-Foy', 'Strasbourg');
  expect(search('saint pancras')).toEqual(['London St Pancras']);
  expect(search('st malo')).toEqual(['Saint-Malo']);
  expect(search('sainte foy')).toEqual(['Ste-Foy']);
  expect(search('st')).toContain('Strasbourg');
  expect(search('st')).toContain('Saint-Malo');
});

test('finds a station by another name, alone or mixed with its own', () => {
  const search = searchIn(['Bruxelles-Midi', 'Brussels', 'Brussel'], ['London Euston', 'Londres', 'Londen']);
  expect(search('brussels')).toEqual(['Bruxelles-Midi']);
  expect(search('brussels midi')).toEqual(['Bruxelles-Midi']);
  // But two other names may not.
  expect(search('londres londen')).toEqual([]);
});

test('puts the best match first', () => {
  // The exact name, names that begin with the query, then the rest.
  expect(searchIn('Port Chester', 'Chesterfield', 'Chester Road', 'Chester')('chester')).toEqual([
    'Chester',
    'Chester Road',
    'Chesterfield',
    'Port Chester',
  ]);
  // Complete words before the beginning of longer ones.
  expect(searchIn('Angersbach', 'Angers St-Laud')('angers')).toEqual(['Angers St-Laud', 'Angersbach']);
  // The name before other names, even when it is longer.
  expect(searchIn(['Köln Süd', 'Cologne'], 'Gare de Cologne')('cologne')).toEqual(['Gare de Cologne', 'Köln Süd']);
  // Shorter names, then alphabetical order.
  expect(searchIn('Lyon Perrache', 'Lyon Vaise', 'Lyon Gorge')('lyon')).toEqual([
    'Lyon Gorge',
    'Lyon Vaise',
    'Lyon Perrache',
  ]);
});

test('puts the main station of a city before its others', () => {
  expect(searchIn('Marseille Blancarde', '*Marseille St-Charles')('marseille')[0]).toBe('Marseille St-Charles');
  // Also by the name of the city in another language, before places that only begin like it.
  expect(searchIn('Romelfing', ['Roma Ostiense', 'Rome'], ['*Roma Termini', 'Rome'])('rome')[0]).toBe('Roma Termini');
  // But not before the exact name, nor for a word in the middle of its name.
  expect(searchIn('*Lens Sud', 'Lens')('lens')[0]).toBe('Lens');
  expect(searchIn('Milano Dateo', '*Cervia Milano Marittima')('milano')[0]).toBe('Milano Dateo');
});

test('returns at most 20 stations, and none for less than 2 letters', () => {
  const search = searchIn(...Array.from({ length: 30 }, (_, i) => `Paris ${i}`));
  expect(search('paris')).toHaveLength(20);
  expect(search('p')).toEqual([]);
  expect(search(' p - ')).toEqual([]);
  expect(search('')).toEqual([]);
});
