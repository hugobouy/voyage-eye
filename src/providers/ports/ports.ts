import { type ListedStation, PORT_ID } from '../../core/station-list.ts';
import { PORTS } from './list.ts';

const TIME_ZONES: Record<string, string> = {
  AL: 'Europe/Tirane',
  BE: 'Europe/Brussels',
  DZ: 'Africa/Algiers',
  ES: 'Europe/Madrid',
  FR: 'Europe/Paris',
  GB: 'Europe/London',
  GG: 'Europe/Guernsey',
  GR: 'Europe/Athens',
  HR: 'Europe/Zagreb',
  IE: 'Europe/Dublin',
  IM: 'Europe/Isle_of_Man',
  IT: 'Europe/Rome',
  JE: 'Europe/Jersey',
  MA: 'Africa/Casablanca',
  MT: 'Europe/Malta',
  NL: 'Europe/Amsterdam',
  TN: 'Africa/Tunis',
};

/** Ferry ports, for journeys entered by hand. */
export const ports: ListedStation[] = PORTS.map(([wikidata, name, country, lng, lat, ...aliases]) => ({
  station: { id: `${PORT_ID}${wikidata}`, name, country, position: [lng, lat], timeZone: timeZoneOf(country, lng) },
  aliases,
}));

function timeZoneOf(country: string, lng: number): string {
  if (country === 'ES' && lng < -10) return 'Atlantic/Canary';
  const timeZone = TIME_ZONES[country];
  if (!timeZone) throw new Error(`No time zone for the ports of ${country}`);
  return timeZone;
}
