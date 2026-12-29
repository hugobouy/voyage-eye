import type { Page } from '@playwright/test';

const TILES = 'https://tiles.openfreemap.org';

/**
 * The parts of the OpenFreeMap style that the app relies on. Its only tile is empty, which is valid, and written in the
 * address itself: while the map waits for a tile it redraws without pause, which is slow without a graphics card.
 */
const STYLE = {
  version: 8,
  glyphs: `${TILES}/fonts/{fontstack}/{range}.pbf`,
  sources: { openmaptiles: { type: 'vector', tiles: ['data:application/x-protobuf,'], maxzoom: 0 } },
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#eeeeee' } }],
};

/**
 * Answers for OpenFreeMap with an empty map, and blocks everything else outside this computer. Returns the list of
 * blocked addresses, which grows while the page is used.
 */
export async function replaceInternet(page: Page): Promise<string[]> {
  const blocked: string[] = [];
  await page.route(
    ({ hostname }) => hostname !== '127.0.0.1',
    async (route) => {
      const url = route.request().url();
      if (url === `${TILES}/styles/positron`) return route.fulfill({ json: STYLE });
      // An empty file is a valid set of letters, with nothing in it.
      if (url.startsWith(`${TILES}/fonts/`)) {
        return route.fulfill({ contentType: 'application/x-protobuf', body: '' });
      }
      blocked.push(url);
      return route.abort();
    },
  );
  return blocked;
}
