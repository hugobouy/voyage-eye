/**
 * Reads the rows of a GTFS table one by one. An optional column that is missing reads as empty; a required one is an
 * error, so that a change of format is noticed.
 */
export function* readTable<Required extends string, Optional extends string = never>(
  text: string,
  required: Required[],
  optional: Optional[] = [],
): Generator<Record<Required | Optional, string>> {
  let columns: [name: Required | Optional, index: number][] | undefined;
  // Not split all at once: the largest table has more than 300,000 lines.
  for (let start = text.startsWith('\uFEFF') ? 1 : 0; start < text.length; ) {
    const newLine = text.indexOf('\n', start);
    const end = newLine === -1 ? text.length : newLine;
    const line = text.slice(start, end).trimEnd();
    start = end + 1;
    if (line === '') continue;

    const cells = splitLine(line);
    if (!columns) {
      const missing = required.find((name) => !cells.includes(name));
      if (missing) throw new Error(`The timetable has no column "${missing}"`);
      columns = [...required, ...optional].map((name) => [name, cells.indexOf(name)]);
      continue;
    }
    const row = {} as Record<Required | Optional, string>;
    for (const [name, index] of columns) row[name] = cells[index] ?? '';
    yield row;
  }
}

function splitLine(line: string): string[] {
  if (!line.includes('"')) return line.split(',');
  // A cell in quotes may contain commas, and quotes written twice.
  return [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(
    ([, quoted, plain]) => quoted?.replaceAll('""', '"') ?? plain ?? '',
  );
}
