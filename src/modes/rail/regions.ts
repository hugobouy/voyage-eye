/** Railways that scripts/rail-network.sh prepares. */
export interface RailRegion {
  /** As in the script. */
  extract: string;
  /** ISO 3166-1 alpha-2 */
  country: string;
  /** For the user, when it is not the whole country. */
  part?: string;
}

/** The same list as in the script: a test compares them. */
export const RAIL_REGIONS: RailRegion[] = [
  { extract: 'france', country: 'FR' },
  { extract: 'great-britain', country: 'GB', part: 'Great Britain' },
  { extract: 'italy', country: 'IT' },
  { extract: 'belgium', country: 'BE' },
  { extract: 'netherlands', country: 'NL' },
  { extract: 'germany/nordrhein-westfalen', country: 'DE', part: 'North Rhine-Westphalia' },
  { extract: 'spain', country: 'ES' },
];
