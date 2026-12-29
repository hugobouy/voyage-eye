// Chooses which copies of our timetables to take from the catalogues of the Transitous archive.
// Kept apart from the downloads so that it can be tested offline.

/** The rows of a CSV file as objects. A cell in quotes may contain commas, line breaks, and quotes written twice. */
export function readCsv(text) {
  const rows = [[]];
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1).push(quoted?.replaceAll('""', '"') ?? plain);
    if (end !== ',') rows.push([]);
  }
  const [names, ...lines] = rows.filter((cells) => cells.length > 1);
  return lines.map((cells) => Object.fromEntries(names.map((name, i) => [name, cells[i] ?? ''])));
}

/**
 * The copies of a feed in one monthly record. Only the address a copy came from tells whether we may use it: the
 * archive also has versions made by others, with terms of their own, under the same name. Those are in `refused`, and
 * so are files known to lack most trains: they would hide the trains of an earlier copy.
 */
export function findCopies(source, { record, date, isRaw, rows }) {
  const copies = [];
  const refused = [];
  for (const row of rows) {
    const { archive_filename, source_url, source_last_modified, feed_format, shard_file, sha256 } = row;
    if (!source.archive.urls.includes(source_url)) {
      if (archive_filename.startsWith(source.archive.name)) {
        refused.push({ date, reason: `it comes from ${source_url || 'an unknown source'}` });
      }
      continue;
    }
    if (source.archive.incomplete?.includes(sha256)) {
      refused.push({ date, reason: 'it lacks most trains' });
      continue;
    }
    // It becomes the name of our file, which must stay in its folder.
    if (!/^\w+$/.test(feed_format)) {
      refused.push({ date, reason: 'its format is not a simple word' });
      continue;
    }
    // The day the archive got the file. A copy can be months older than the record it is in.
    const retrieved = /^\d{4}-\d{2}-\d{2}(?=T)/.exec(source_last_modified)?.[0];
    copies.push({
      id: source.id,
      date: retrieved ?? date,
      isDateKnown: retrieved !== undefined,
      isRaw,
      file: `${feed_format}.zip`,
      record,
      shard: shard_file,
      offset: Number(row.offset),
      length: Number(row.length),
      sha256,
    });
  }
  return { copies, refused };
}

/**
 * The copies of one feed to keep, oldest first: one a day, the file as published rather than the one cleaned by
 * Transitous, and not the same file twice in a row.
 */
export function chooseCopies(copies) {
  const byDate = new Map();
  for (const copy of copies) {
    const other = byDate.get(copy.date);
    if (!other || (copy.isRaw && !other.isRaw)) byDate.set(copy.date, copy);
  }
  return [...byDate.values()]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .filter((copy, i, sorted) => copy.sha256 !== sorted[i - 1]?.sha256);
}
