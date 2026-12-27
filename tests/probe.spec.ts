import { type Page, test } from '@playwright/test';
import { startApp } from './app.ts';
import { replaceInternet } from './internet.ts';

// Temporary measurements. Not to be merged.
const VARIANTS: Record<string, [string, string][]> = {
  'as it is': [],
  'no antialiasing': [['antialias: true', 'antialias: false']],
  'wait for each drawing': [
    ['await yieldToBrowser();', 'const g = map.getCanvas().getContext("webgl2"); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); await yieldToBrowser();'],
  ],
};

for (const [name, changes] of Object.entries(VARIANTS)) {
  test(name, async ({ page }) => {
    test.setTimeout(100_000);
    const app = await startApp();
    await replaceInternet(page);
    await measure(page);
    await page.route('**/scene/base-map.ts*', async (route) => {
      const response = await route.fetch();
      let body = await response.text();
      const all: [string, string][] = [
        ...changes,
        ['const TIME_LIMIT = 3e4', 'const TIME_LIMIT = 9e4'],
        ['const TIME_LIMIT = 30000', 'const TIME_LIMIT = 90000'],
        ['const TIME_LIMIT = 30_000', 'const TIME_LIMIT = 90_000'],
        ['let retries = 0;', 'let retries = 0; let loops = 0; const say = window.say; const began = performance.now();'],
        ['map.redraw();', 'map.redraw(); loops++;'],
        ['} else if (map.loaded()) {', '} else if (map.loaded()) { if (window.quiet !== true || loops > 3) say(`map complete: ${loops} redraws, ${Math.round(performance.now() - began)} ms`);'],
      ];
      for (const [from, to] of all) {
        if (body.includes(from)) body = body.replace(from, to);
        else if (!from.includes('TIME_LIMIT')) console.log('  not in the code:', from);
      }
      await route.fulfill({ response, body });
    });
    await page.goto(app.url);
    const id = await page.evaluate(async () => {
      const get = async (q: string) => (await (await fetch(`/api/stations?q=${q}`)).json()).stations[0].id;
      const body = JSON.stringify({ mode: 'rail', serviceDate: '2026-12-17', serviceName: 'TER 1', stationIds: [await get('lille'), await get('lens')] });
      return (await (await fetch('/api/journeys', { method: 'POST', headers: { 'content-type': 'application/json' }, body })).json()).id;
    });
    console.log('  journey', id ? 'saved' : 'NOT saved');
    await page.reload();
    await page.getByRole('button', { name: 'Show route of TER 1' }).click();
    await page.getByText('29 km by rail', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create video' }).click();
    const outcome = page.getByText('Preview ready.').or(page.getByText('Preview not loaded'));
    await outcome.first().waitFor({ state: 'attached', timeout: 80_000 }).then(
      async () => console.log('  preview:', await outcome.first().textContent()),
      () => console.log('  preview: nothing after 80 s'),
    );
    await page.getByRole('button', { name: 'Export video' }).click({ timeout: 5000 }).then(() => page.waitForTimeout(process.env.CI ? 25_000 : 10_000), () => console.log('  no export'));
    await app.close();
  });
}

async function measure(page: Page) {
  page.on('console', (m) => (m.text().startsWith('@') || m.type() === 'error') && console.log(' ', m.text().slice(0, 300)));
  await page.addInitScript(async () => {
    const w = window as any;
    w.say = (text: string) => console.log(`@${Math.round(performance.now())} ${text}`);
    document.addEventListener('click', (e) => w.say(`click ${(e.target as HTMLElement).textContent}`), true);
    const P = CanvasRenderingContext2D.prototype as any;
    const draw = P.drawImage;
    let slow = 0;
    P.drawImage = function (...a: unknown[]) {
      const t = performance.now();
      draw.apply(this, a);
      const ms = performance.now() - t;
      if (ms > 100 && slow++ < 12) w.say(`drawImage ${this.canvas.width}: ${Math.round(ms)} ms`);
    };
    const { isConfigSupported } = VideoEncoder;
    const { configure, encode } = VideoEncoder.prototype;
    VideoEncoder.isConfigSupported = async (c) => {
      const r = await isConfigSupported.call(VideoEncoder, { ...c, hardwareAcceleration: 'prefer-software' });
      const hard = await isConfigSupported.call(VideoEncoder, c);
      w.say(`encoder ${c.codec} ${c.width}: software ${r.supported}, as asked ${hard.supported}`);
      return r;
    };
    VideoEncoder.prototype.configure = function (c) { configure.call(this, { ...c, hardwareAcceleration: 'prefer-software' }); };
    let n = 0;
    VideoEncoder.prototype.encode = function (...a) {
      n++;
      const t = performance.now();
      encode.apply(this, a);
      w.quiet = true;
      if (n < 8 || n % 10 === 0) w.say(`encode ${n}, queue ${this.encodeQueueSize}, call ${Math.round(performance.now() - t)} ms`);
    };
  });
}
