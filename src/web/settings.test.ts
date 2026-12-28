import { expect, it } from 'vitest';
import { parseSettings, type Settings } from './settings.ts';

const defaults: Settings = { theme: 'system', format: { date: 'day-first', distance: 'km' } };

it('reads what was saved', () => {
  const settings: Settings = { theme: 'dark', format: { date: 'month-first', distance: 'mi' } };
  expect(parseSettings(JSON.stringify(settings))).toEqual(settings);
});

it('uses the default for what is missing or damaged, and keeps the rest', () => {
  for (const saved of [null, '', '{', 'null', '7', '[]', '{"theme":"toString","format":null}']) {
    expect(parseSettings(saved)).toEqual(defaults);
  }
  expect(parseSettings('{"theme":"pink","format":{"date":3,"distance":"mi"}}')).toEqual({
    ...defaults,
    format: { date: 'day-first', distance: 'mi' },
  });
});
