import { DEFAULT_FORMAT, type TextFormat } from '../core/format.ts';

// What the user chooses for the whole app. It is kept in the browser: see use-settings.ts.

export interface Settings {
  /** "system" follows the computer, also when it changes. */
  theme: 'system' | 'light' | 'dark';
  format: TextFormat;
}

/** What each setting can be, and how the page calls it. */
export const SETTING_LABELS = {
  theme: { light: 'Light', dark: 'Dark', system: 'Same as the system' },
  date: { 'day-first': '12 September 2026', 'month-first': 'September 12, 2026' },
  distance: { km: 'Kilometres', mi: 'Miles' },
};

/** Settings as they were saved. What is missing or damaged has its default value. */
export function parseSettings(saved: string | null): Settings {
  const { theme, format } = toObject(parseJson(saved));
  const { date, distance } = toObject(format);
  return {
    theme: oneOf(SETTING_LABELS.theme, theme, 'system'),
    format: {
      date: oneOf(SETTING_LABELS.date, date, DEFAULT_FORMAT.date),
      distance: oneOf(SETTING_LABELS.distance, distance, DEFAULT_FORMAT.distance),
    },
  };
}

function parseJson(text: string | null): unknown {
  try {
    return JSON.parse(text ?? '');
  } catch {
    return undefined;
  }
}

const toObject = (value: unknown): Record<string, unknown> => Object(value);

function oneOf<Option extends string>(options: Record<Option, string>, value: unknown, otherwise: Option): Option {
  return typeof value === 'string' && Object.hasOwn(options, value) ? (value as Option) : otherwise;
}
