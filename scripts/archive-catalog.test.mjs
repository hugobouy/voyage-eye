import { expect, test } from 'vitest';
import { chooseCopies, findCopies, readCsv } from './archive-catalog.mjs';

const source = {
  id: 'it-train',
  archive: { name: 'it_train.', urls: ['https://official.example/a.zip'], incomplete: ['half'] },
};

const HEADER =
  'archive_filename,shard_file,offset,length,sha256,feed_format,publisher_name,source_url,source_last_modified';

const find = (record, ...lines) =>
  findCopies(source, { record: 1, isRaw: false, ...record, rows: readCsv([HEADER, ...lines].join('\n')) });

test('takes the copies from the official address only, whatever their name', () => {
  const { copies, refused } = find(
    { date: '2026-10-05' },
    'it_train.gtfs.zip,feeds_i.zip,53,10,aa,gtfs,"Repackager, ""free""",https://repackager.example/a.zip,2026-10-04T09:00:00Z',
    'it_train.gtfs.zip,feeds_i.zip,63,10,bb,gtfs,Train,,2026-10-04T09:00:00Z',
    'it_train.gtfs.zip,feeds_i.zip,73,10,half,gtfs,Train,https://official.example/a.zip,2026-10-04T09:00:00Z',
    'it_other-name.netex.zip,feeds_i.zip,83,20,cc,netex,Train,https://official.example/a.zip,2026-05-27T23:59:00Z',
    'gb_rail.gtfs.zip,feeds_g.zip,53,10,dd,gtfs,Train,https://gb.example/a.zip,2026-10-04T09:00:00Z',
  );
  // The date is the one of the file, not of the archive.
  expect(copies).toEqual([
    {
      id: 'it-train',
      date: '2026-05-27',
      isDateKnown: true,
      isRaw: false,
      file: 'netex.zip',
      record: 1,
      shard: 'feeds_i.zip',
      offset: 83,
      length: 20,
      sha256: 'cc',
    },
  ]);
  expect(refused.map(({ reason }) => reason)).toEqual([
    'it comes from https://repackager.example/a.zip',
    'it comes from an unknown source',
    'it lacks most trains',
  ]);
});

test('refuses a format that would lead to another folder', () => {
  const { copies, refused } = find(
    { date: '2026-10-05' },
    'it_train.gtfs.zip,feeds_i.zip,1,2,aa,../../../evil,,https://official.example/a.zip,',
  );
  expect(copies).toEqual([]);
  expect(refused).toEqual([{ date: '2026-10-05', reason: 'its format is not a simple word' }]);
});

test('uses the date of the archive when the file has none', () => {
  const { copies } = find(
    { date: '2026-10-05' },
    'it_train.gtfs.zip,feeds_i.zip,1,2,aa,gtfs,,https://official.example/a.zip,',
  );
  expect(copies[0]).toMatchObject({ date: '2026-10-05', isDateKnown: false });
});

test('keeps one copy a day, as published, and not the same file twice in a row', () => {
  const copy = (date, sha256, isRaw = false) => ({ date, sha256, isRaw });
  const chosen = chooseCopies([
    copy('2026-03-02', 'b'),
    copy('2026-01-19', 'a'),
    copy('2026-02-02', 'a'),
    copy('2026-04-06', 'a'),
    copy('2026-12-04', 'cleaned'),
    copy('2026-12-04', 'published', true),
  ]);
  expect(chosen.map(({ date, sha256 }) => `${date} ${sha256}`)).toEqual([
    '2026-01-19 a',
    '2026-03-02 b',
    '2026-04-06 a',
    '2026-12-04 published',
  ]);
});
