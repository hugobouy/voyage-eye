import { expect, it } from 'vitest';
import { distance } from '../../core/distance.ts';
import { isPort } from '../../core/station-list.ts';
import { ports } from './ports.ts';

const port = (name: string) => {
  const found = ports.find(({ station }) => station.name === name)?.station;
  if (!found) throw new Error(`No ${name}`);
  return found;
};

it('lists ports that the page can tell apart, each with a time zone', () => {
  const stations = ports.map(({ station }) => station);
  // The page recognises a place by its name and country, and names of ports must differ from those of stations.
  expect(new Set(stations.map(({ name, country }) => `${name}, ${country}`)).size).toBe(ports.length);
  expect(new Set(stations.map(({ id }) => id)).size).toBe(ports.length);
  for (const station of stations) {
    expect(station.name).toMatch(/port\b|poort$/i);
    expect(isPort(station)).toBe(true);
    expect(() => new Intl.DateTimeFormat('en', { timeZone: station.timeZone })).not.toThrow();
  }
  expect(port('Las Palmas Port').timeZone).toBe('Atlantic/Canary');
});

it('has positions as longitude then latitude, and in the right place', () => {
  // Kilometres in a straight line.
  const apart = (a: string, b: string) => distance(port(a).position, port(b).position) / 1000;
  expect(apart('Holyhead Port', 'Dublin Port')).toBeCloseTo(105, -1);
  expect(apart('Dover Port', 'Calais Port')).toBeCloseTo(40, -1);
  expect(apart('Barcelona Port', 'Palma Port')).toBeCloseTo(206, -1);
  expect(apart('Civitavecchia Port', 'Olbia Port')).toBeCloseTo(229, -1);
});
