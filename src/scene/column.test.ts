import { describe, expect, it } from 'vitest';
import { type ColumnTexts, layoutColumn, MARGIN } from './column.ts';
import { type Measure, wrap } from './text-wrap.ts';

/** Every character is half as wide as the text is high. */
const measure: Measure = (text, { size }) => (text.length * size) / 2;
const texts: ColumnTexts = {
  from: 'Paris',
  to: 'London',
  date: '17 December 2026',
  train: ['Eurostar'],
  distance: '491 km',
};
const titleOf = (names: Partial<ColumnTexts>) => layoutColumn({ ...texts, ...names }, measure).title;

describe('layoutColumn', () => {
  it('shows short names in the largest size, one per line', () => {
    const { lines, style } = titleOf({});
    expect(lines.map(({ text }) => text)).toEqual(['Paris', 'to London']);
    expect(style.size).toBe(100);
  });

  it('makes long names smaller, without cutting a word', () => {
    const { lines, style } = titleOf({ from: 'Paris Gare du Nord', to: 'London St Pancras International' });
    expect(lines.map(({ text }) => text).join(' ')).toBe('Paris Gare du Nord to London St Pancras International');
    expect(lines).toHaveLength(3);
    expect(style.size).toBeLessThan(100);
  });

  it.each([
    ['many words', 'Saint Something on the Water '.repeat(8)],
    ['one endless word', 'Llanfairpwllgwyngyll'.repeat(8)],
  ])('never leaves the column or the screen with %s', (_, name) => {
    const column = layoutColumn({ ...texts, from: name, to: name, train: [name, name] }, measure);
    expect(column.right).toBeLessThanOrEqual(MARGIN + 580);
    // The credit is under it.
    expect(column.distanceY).toBeLessThan(940);
  });
});

describe('wrap', () => {
  const style = { size: 20, weight: 400 } as const;

  it('keeps a name with a hyphen on one line when it fits', () => {
    expect(wrap('Marseille St-Charles', style, 140, measure).lines).toEqual(['Marseille', 'St-Charles']);
  });

  it('breaks a long word at its hyphens', () => {
    expect(wrap('Saint-Pierre-des-Corps gare', style, 140, measure)).toEqual({
      lines: ['Saint-Pierre-', 'des-Corps gare'],
      isCut: false,
    });
  });

  it('says that there was more', () => {
    expect(wrap('one two three', style, 60, measure, 2)).toEqual({ lines: ['one', 'two…'], isCut: true });
  });
});
