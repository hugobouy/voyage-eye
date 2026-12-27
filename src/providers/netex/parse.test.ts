import { expect, test } from 'vitest';
import { netex, type StopRow } from './fixture.ts';
import { parseNetex } from './parse.ts';

const FLORENCE: StopRow = ['830006421', 'FIRENZE S.M.N.', 11.25, 43.78];
const MILAN: StopRow = ['830001700', 'MILANO CENTRALE', 9.2, 45.49];

/** Read in small pieces, that cut through tags and letters. */
async function parse(text: string) {
  async function* pieces() {
    const bytes = new TextEncoder().encode(text);
    for (let i = 0; i < bytes.length; i += 7) yield bytes.subarray(i, i + 7);
  }
  return parseNetex(pieces(), (_, name) => ({ name }));
}

test('reads a journey, with its stops in order', async () => {
  const file = netex(
    [FLORENCE, MILAN],
    [
      {
        id: 'J',
        from: '2026-12-11',
        bits: '101',
        calls: [
          ['830006421', '-', '23:05'],
          ['830001700', '00:55+1', '-'],
        ],
      },
    ],
  );
  expect(await parse(file)).toEqual([
    {
      id: 'J',
      name: '9544',
      line: { name: 'Frecciarossa', mode: 'rail' },
      days: [{ from: '2026-12-11', bits: '101' }],
      calls: [
        {
          stop: { code: '830006421', name: 'FIRENZE S.M.N.', position: [11.25, 43.78] },
          departure: (23 * 60 + 5) * 60,
          canBoard: true,
          canAlight: true,
        },
        {
          stop: { code: '830001700', name: 'MILANO CENTRALE', position: [9.2, 45.49] },
          arrival: (24 * 60 + 55) * 60,
          canBoard: false,
          canAlight: true,
        },
      ],
    },
  ]);
});

test('reads names however they are written', async () => {
  const stops: StopRow[] = [
    ['1', "<![CDATA[FAGARE']]>", 12, 45],
    ['2', 'S. Donà &amp; Jesolo', 12, 45],
  ];
  const calls: [string, string, string][] = [
    ['1', '-', '09:00'],
    ['2', '10:00', '-'],
  ];
  const [journey] = await parse(netex(stops, [{ id: 'J', calls }]));
  expect(journey?.calls.map(({ stop }) => stop.name)).toEqual(["FAGARE'", 'S. Donà & Jesolo']);
});

test('says what is wrong when the format changes or the file is cut', async () => {
  const calls: [string, string, string][] = [['830006421', '-', '09:00']];
  await expect(parse(netex([], [{ id: 'J', calls }]))).rejects.toThrow('"stop:830006421" before describing it');
  const file = netex([FLORENCE], [{ id: 'J', calls }]);
  await expect(parse(file.replaceAll('ValidDayBits', 'Days'))).rejects.toThrow('has no ValidDayBits');
  await expect(parse(file.slice(0, -40))).rejects.toThrow();
});
