import { expect, it } from 'vitest';
import { DEFAULT_FORMAT, formatDate, formatDates, formatDistance, type TextFormat } from './format.ts';

const american: TextFormat = { date: 'month-first', distance: 'mi' };

it('writes the date without shifting it, in both orders', () => {
  expect(formatDate('2025-11-03', DEFAULT_FORMAT)).toBe('3 November 2025');
  expect(formatDate('2025-01-01', DEFAULT_FORMAT)).toBe('1 January 2025');
  expect(formatDate('2025-01-01', american)).toBe('January 1, 2025');
});

it('writes several days as one range', () => {
  expect(formatDates('2026-12-17', '2026-12-17', american)).toBe('December 17, 2026');
  expect(formatDates('2026-12-17', '2026-12-18', DEFAULT_FORMAT)).toMatch(/^17\s*–\s*18 December 2026$/);
  expect(formatDates('2026-12-17', '2026-12-18', american)).toMatch(/^December 17\s*–\s*18, 2026$/);
});

it('writes distances in whole kilometres or miles', () => {
  expect(formatDistance(465_600, DEFAULT_FORMAT)).toBe('466 km');
  expect(formatDistance(1_234_000, DEFAULT_FORMAT)).toBe('1,234 km');
  expect(formatDistance(465_600, american)).toBe('289 mi');
  expect(formatDistance(2_000_000, american)).toBe('1,243 mi');
});
