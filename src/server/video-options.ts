import {
  MAX_VIDEO_NAME,
  VIDEO_FPS,
  VIDEO_LENGTHS,
  VIDEO_SIZES,
  VIDEO_TEXTS,
  type VideoName,
  type VideoOptions,
} from '../core/video.ts';
import { InvalidRequestError, parseObject } from './new-journey.ts';

export const MAX_STATION_ID = 200;
/** What an id of a look or a colour is like. Which ones exist is only known by `scene`. */
const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

/** How to check each option. The compiler refuses one that is missing here. */
const PARSERS: { [Key in keyof Required<VideoOptions>]: (value: unknown, field: Key) => VideoOptions[Key] } = {
  from: parseName,
  to: parseName,
  look: parseId,
  routeColour: parseId,
  length: (value, field) => parseChoice(value, VIDEO_LENGTHS, field),
  hiddenTexts: parseHiddenTexts,
  size: (value, field) => parseChoice(value, VIDEO_SIZES, field),
  fps: (value, field) => parseChoice(value, VIDEO_FPS, field),
};

/** Checks a request body. An unknown option is refused rather than lost without a word. */
export function parseVideoOptions(body: unknown): VideoOptions {
  const entries = Object.entries(parseObject(body)).map(([field, value]) => {
    if (!Object.hasOwn(PARSERS, field)) throw new InvalidRequestError('There is no such option', field);
    const parse = PARSERS[field as keyof VideoOptions] as (value: unknown, field: string) => unknown;
    return [field, parse(value, field)];
  });
  return Object.fromEntries(entries);
}

function parseName(value: unknown, field: string): VideoName {
  const { name, stationId, ...others } = (value ?? {}) as Record<string, unknown>;
  if (Object.keys(others).length > 0) throw new InvalidRequestError(`${field} has only a name and a stationId`, field);
  const text = typeof name === 'string' ? name.trim() : '';
  if (text === '' || text.length > MAX_VIDEO_NAME) {
    throw new InvalidRequestError(`${field} needs a name of 1 to ${MAX_VIDEO_NAME} characters`, field);
  }
  if (typeof stationId !== 'string' || stationId.length > MAX_STATION_ID) {
    throw new InvalidRequestError(`${field} needs the stationId it was written for`, field);
  }
  return { name: text, stationId };
}

function parseId(value: unknown, field: string): string {
  if (typeof value !== 'string' || !ID.test(value)) {
    throw new InvalidRequestError(`${field} must be an id: at most 40 small letters, digits and hyphens`, field);
  }
  return value;
}

function parseHiddenTexts(value: unknown, field: string): VideoOptions['hiddenTexts'] {
  if (!Array.isArray(value) || new Set(value).size < value.length) {
    throw new InvalidRequestError(`${field} must be a list, with nothing twice`, field);
  }
  return value.map((text) => parseChoice(text, VIDEO_TEXTS, field));
}

function parseChoice<T>(value: unknown, choices: readonly T[], field: string): T {
  const choice = choices.find((each) => each === value);
  if (choice === undefined) throw new InvalidRequestError(`${field} must be one of ${choices.join(', ')}`, field);
  return choice;
}
