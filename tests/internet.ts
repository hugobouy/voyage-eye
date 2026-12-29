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

/** The map then has a tile that only arrives when the function it returns is called. Call it after `replaceInternet`. */
export async function holdTile(page: Page): Promise<() => void> {
  let send = () => {};
  const isSent = new Promise<void>((resolve) => {
    send = resolve;
  });
  const sources = { openmaptiles: { ...STYLE.sources.openmaptiles, tiles: [`${TILES}/held/{z}/{x}/{y}.pbf`] } };
  await page.route(`${TILES}/styles/positron`, (route) => route.fulfill({ json: { ...STYLE, sources } }));
  await page.route(`${TILES}/held/**`, async (route) => {
    await isSent;
    await route.fulfill({ contentType: 'application/x-protobuf', body: '' });
  });
  return send;
}
