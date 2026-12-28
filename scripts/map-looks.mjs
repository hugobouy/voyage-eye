// Makes the small maps of the five looks, src/web/map-looks. Run it again after changing the colours of a look, and look
// at the result. Needs the internet, for the map. Usage: node scripts/map-looks.mjs
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const src = join(import.meta.dirname, '../src');
const server = await createServer({
  root: src,
  configFile: false,
  // Not the one of the app, which may be running from the same folder.
  cacheDir: join(src, '../node_modules/.cache/vite-map-looks'),
  logLevel: 'warn',
  server: { host: '127.0.0.1' },
});
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  // Any address of the server, to load modules from. The app itself is not needed.
  await page.route('**/blank', (route) => route.fulfill({ contentType: 'text/html', body: '' }));
  await page.goto(`${server.resolvedUrls.local[0]}blank`);
  const pictures = await page.evaluate(async () => {
    const { createBaseMap } = await import('/scene/base-map.ts');
    const { LOOKS } = await import('/scene/looks.ts');
    const { toWorld } = await import('/core/mercator.ts');
    // Marseille and Toulon: a coast, cities, woods and fields.
    const view = { centre: toWorld([5.62, 43.28]), zoom: 8.6 };
    // The middle of the picture, twice as large as shown, for screens with small pixels.
    const [width, height] = [240, 144];
    const made = {};
    for (const [id, look] of Object.entries(LOOKS)) {
      const map = await createBaseMap(view, 960, look);
      const canvas = new OffscreenCanvas(width, height);
      const x = (map.canvas.width - width) / 2;
      const y = (map.canvas.height - height) / 2;
      canvas.getContext('2d').drawImage(map.canvas, x, y, width, height, 0, 0, width, height);
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.95 });
      made[id] = [...new Uint8Array(await blob.arrayBuffer())];
      map.remove();
    }
    return made;
  });
  for (const [id, bytes] of Object.entries(pictures)) {
    await writeFile(join(src, `web/map-looks/${id}.webp`), new Uint8Array(bytes));
    console.log(`${id}: ${bytes.length} bytes`);
  }
} finally {
  await browser.close();
  await server.close();
}
