import type { ListedStation } from '../../core/station-list.ts';
import { ALIASES, MAIN, NAMES, POSITIONS } from './corrections.ts';

/** Trenitalia's own code is the European one for railway stations. The higher numbers are mostly bus stops. */
const ITALIAN_STATION = /^83(0\d|1[0-2])\d{3}$/;
/** The list gives this code to Brianco, but it is Agognate, 35 km away. */
const WRONG_CODE = '8300075';

const COUNTRIES = new Set(['FR', 'IT', 'ES', 'GB', 'BE', 'NL', 'DE', 'CH', 'LU', 'AT', 'MC', 'AD', 'PT']);

/** Reads Trainline's stations.csv: separated by semicolons, "t" and "f" for booleans, never quoted. */
export function parseStations(csv: string): ListedStation[] {
  const [header = '', ...lines] = csv.split(/\r?\n/).filter((line) => line !== '');
  const columns = header.split(';');
  const column = (name: string) => {
    const index = columns.indexOf(name);
    if (index === -1) throw new Error(`The Trainline station list has no column "${name}"`);
    return (row: string[]) => row[index] ?? '';
  };

  const id = column('id');
  const name = column('name');
  const latitude = column('latitude');
  const longitude = column('longitude');
  const parentId = column('parent_station_id');
  const country = column('country');
  const timeZone = column('time_zone');
  const isCity = column('is_city');
  const isMain = column('is_main_station');
  const sameAs = column('same_as');
  const trenitaliaId = column('trenitalia_id');
  const italianUic = (row: string[]) =>
    ITALIAN_STATION.test(trenitaliaId(row)) && trenitaliaId(row) !== WRONG_CODE ? trenitaliaId(row) : '';
  const ownUic = column('uic');
  // Gijón and a few others have no code here, but in Spain it is 71 followed by the national code, which Renfe uses.
  const renfeId = column('renfe_id');
  const spanishUic = (row: string[]) =>
    country(row) === 'ES' && /^\d{5}$/.test(renfeId(row)) ? `71${renfeId(row)}` : '';
  const uic = (row: string[]) => ownUic(row) || italianUic(row) || spanishUic(row);
  // Rows without any of these are mostly bus stops, or copies of a station for one seller.
  // `is_suggestable` is no help: it hides real stations such as Meaux.
  const railwayIds = [uic, column('atoc_id'), column('trenord_id')];
  const translations = columns.filter((title) => title.startsWith('info:')).map(column);
  const translatedNames = (row: string[]) => translations.map((read) => read(row)).filter((text) => text !== '');

  const rows = lines.map((line) => line.split(';'));
  const isStation = (row: string[]) =>
    latitude(row) !== '' && longitude(row) !== '' && railwayIds.some((read) => read(row) !== '') && sameAs(row) === '';
  const parentIds = new Set(rows.map(parentId));
  const parentIdsOfStations = new Set(rows.filter(isStation).map(parentId));

  // "Paris" or "London" as a whole is not a place where a train stops, but its translated names help to find its
  // stations: "Brussels" and "Cologne" are written nowhere else.
  // Some stations are marked as cities too. They have no other station (Girona), are part of a city themselves (the
  // station of Poitiers only has a bus station below it), or have the same code at Trenitalia (Brescia).
  const isAlsoAStation = (row: string[]) =>
    isStation(row) &&
    (parentId(row) !== '' ||
      !parentIdsOfStations.has(id(row)) ||
      (ownUic(row) !== '' && ownUic(row) === italianUic(row)));
  const isCityGroup = (row: string[]) => isCity(row) === 't' && parentIds.has(id(row)) && !isAlsoAStation(row);
  const cityNames = new Map(rows.filter(isCityGroup).map((row) => [id(row), translatedNames(row)]));

  return rows
    .filter((row) => isStation(row) && !cityNames.has(id(row)) && COUNTRIES.has(country(row)))
    .map((row) => ({
      station: {
        id: `trainline:${id(row)}`,
        name: NAMES[id(row)] ?? name(row),
        position: POSITIONS[id(row)] ?? [Number(longitude(row)), Number(latitude(row))],
        timeZone: timeZone(row),
        country: country(row),
      },
      aliases: [
        ...new Set([...translatedNames(row), ...(cityNames.get(parentId(row)) ?? []), ...(ALIASES[id(row)] ?? [])]),
      ],
      ...((isMain(row) === 't' || MAIN.has(id(row))) && { isMain: true }),
      ...(uic(row) && { uic: uic(row) }),
      ...(italianUic(row) && italianUic(row) !== uic(row) && { otherUic: italianUic(row) }),
    }));
}
