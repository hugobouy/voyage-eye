import { describe, expect, it } from 'vitest';
import { type ColumnTexts, type LegTexts, layoutColumn, MARGIN, type PlacedLine } from './column.ts';
import { type Measure, wrap } from './text-wrap.ts';

/** Every character is half as wide as the text is high. */
const measure: Measure = (text, { size }) => (text.length * size) / 2;
const texts: ColumnTexts = {
  from: 'Paris',
  to: 'London',
  legs: [{ date: '17 December 2026', train: ['Eurostar'] }],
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
    const column = layoutColumn(
      { ...texts, from: name, to: name, legs: [{ date: '17 December 2026', train: [name, name] }] },
      measure,
    );
    expect(column.right).toBeLessThanOrEqual(MARGIN + 580);
    // The two small lines at the bottom are under it.
    expect(column.distanceY).toBeLessThan(910);
  });
});

it('keeps the distance in one place, below the leg with the most lines', () => {
  const date = '17 December 2026';
  const short = { date, train: ['Bus'] };
  const long = { date, train: ['TGV INOUI 6607', 'SNCF'] };
  const column = layoutColumn({ ...texts, legs: [short, long] }, measure);
  expect(column.distanceY).toBe(layoutColumn({ ...texts, legs: [long] }, measure).distanceY);
  const [first, second] = column.details.lines;
  expect(first).toHaveLength(2);
  expect(second?.[0]).toEqual(first?.[0]);
  expect(second?.at(-1)?.y).toBeLessThan((column.distanceY as number) - 58);
});

describe('hidden texts', () => {
  const [leg] = texts.legs as [LegTexts];
  const [date] = layoutColumn(texts, measure).details.lines[0] as [PlacedLine];
  const { distance: _, ...withoutDistance } = texts;

  it('move the texts below up', () => {
    const noDate = layoutColumn({ ...texts, legs: [{ train: leg.train }] }, measure);
    expect(noDate.details.lines).toEqual([[{ text: 'Eurostar', y: date.y }]]);
    const noTrain = layoutColumn({ ...texts, legs: [{ ...leg, train: [] }] }, measure);
    expect(noTrain.details.lines).toEqual([[date]]);
    const usual = layoutColumn(texts, measure).distanceY as number;
    expect([noDate.distanceY, noTrain.distanceY]).toEqual([usual - 56, usual - 56]);
  });

  it('leave the distance right below the title when it is alone', () => {
    const column = layoutColumn({ ...texts, legs: [{ train: [] }, { train: [] }] }, measure);
    expect(column.details.lines).toEqual([[], []]);
    expect(column.distanceY).toBeGreaterThan((column.title.lines.at(-1)?.y as number) + 58);
    expect(column.distanceY).toBeLessThan(date.y + 58);
  });

  it('take no room', () => {
    const wide = { ...withoutDistance, from: 'A', to: 'B', legs: [{ train: ['A rather long name'] }] };
    expect(layoutColumn(wide, measure).distanceY).toBeUndefined();
    expect(layoutColumn({ ...wide, legs: [{ train: [] }] }, measure).right).toBeLessThan(
      layoutColumn(wide, measure).right,
    );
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
