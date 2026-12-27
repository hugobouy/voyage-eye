/** OpenStreetMap tags of a way. See https://wiki.openstreetmap.org/wiki/Tag:railway=rail */
export type Tags = Record<string, string | undefined>;

const KM_PER_MILE = 1.609;

// Speeds in km/h, used when the map gives none. They only have to rank lines correctly.
const HIGH_SPEED_LINE = 250;
const MAIN_LINE = 120;
const OTHER_LINE = 80;
/** No train in our countries runs faster in service. */
const MAX_SPEED = 320;

// Sidings and industrial tracks often run beside a line. These limits stop them from being used as short cuts.
const SIDING = 20;
/** Trains do change track in the middle of a journey, so crossovers cost less than sidings. */
const CROSSOVER = 60;

/** Standard gauge railways, without yards: trams, metros and narrow gauge lines are other networks. */
export function isUsableTrack(tags: Tags): boolean {
  const standardGauge = !tags.gauge || tags.gauge.includes('1435');
  return tags.railway === 'rail' && standardGauge && tags.service !== 'yard';
}

/** km/h */
export function trackSpeed(tags: Tags): number {
  const speed = Math.min(signedSpeed(tags.maxspeed) ?? defaultSpeed(tags), MAX_SPEED);
  if (tags.service) return Math.min(speed, tags.service === 'crossover' ? CROSSOVER : SIDING);
  const passengerLine = !tags.usage || tags.usage === 'main' || tags.usage === 'branch';
  return passengerLine ? speed : Math.min(speed, SIDING);
}

/** km/h, or undefined when `maxspeed` is missing or not a number, such as "signals". */
function signedSpeed(maxspeed = ''): number | undefined {
  const speed = Number.parseFloat(maxspeed) * (maxspeed.includes('mph') ? KM_PER_MILE : 1);
  return speed > 0 ? speed : undefined;
}

function defaultSpeed(tags: Tags): number {
  if (tags.highspeed === 'yes') return HIGH_SPEED_LINE;
  return tags.usage === 'main' ? MAIN_LINE : OTHER_LINE;
}
