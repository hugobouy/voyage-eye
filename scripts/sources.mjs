import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** The timetables of sources.json with these ids, or all of them. Stops the program when an id is unknown. */
export async function chooseSources(ids = []) {
  const all = JSON.parse(await readFile(join(import.meta.dirname, 'sources.json'), 'utf8'));
  const unknown = ids.filter((id) => !all.some((source) => source.id === id));
  if (unknown.length) {
    console.error(`Unknown source: ${unknown.join(', ')}`);
    process.exit(2);
  }
  return ids.length ? all.filter(({ id }) => ids.includes(id)) : all;
}
