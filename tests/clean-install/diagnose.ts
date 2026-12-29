import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, test } from '@playwright/test';
import { startApp } from './app.ts';

const RESULTS = join(import.meta.dirname, '../../node_modules/.cache/clean-install-results');
test('diagnose', async () => {
  await mkdir(RESULTS, { recursive: true });
  const app = await startApp(join(RESULTS, `start-${Date.now()}.log`));
  try {
    const variants: [string, string[], number][] = [
      ['default', [], 0],
      ['pause of 50 ms', [], 50],
      ['warp', ['--use-angle=d3d11-warp'], 0],
      ['warp, pause of 50 ms', ['--use-angle=d3d11-warp'], 50],
      ['default again', [], 0],
    ];
    for (const [name, args, pause] of variants) {
      const browser = await chromium.launch({ channel: 'chrome', args });
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      await page.addInitScript((pause) => {
        const counts = { draws: 0 };
        Object.assign(window, { counts });
        const { readPixels } = WebGL2RenderingContext.prototype;
        WebGL2RenderingContext.prototype.readPixels = function (...all: unknown[]) {
          counts.draws++;
          return Reflect.apply(readPixels, this, all);
        };
        const { postMessage } = MessagePort.prototype;
        MessagePort.prototype.postMessage = function (...all: unknown[]) {
          if (pause && all.length === 1 && all[0] === null) {
            setTimeout(() => Reflect.apply(postMessage, this, all), pause);
          } else Reflect.apply(postMessage, this, all);
        };
      }, pause);
      const start = Date.now();
      const at = () => ((Date.now() - start) / 1000).toFixed(1);
      const ids: string[] = [];
      for (const q of ['Paris Gare de Lyon', 'Lyon Part-Dieu']) {
        const found = await (await page.request.get(`${app.url}/api/stations?q=${encodeURIComponent(q)}&mode=bus`)).json();
        ids.push((found.stations ?? found)[0].id);
      }
      const data = { mode: 'bus', serviceDate: '2026-12-17', stationIds: ids, serviceName: 'Bus' };
      const { id } = await (await page.request.post(`${app.url}/api/journeys`, { data })).json();
      const asked = new Map<string, string>();
      page.on('request', (r) => /pbf$/.test(r.url()) && asked.set(r.url(), at()));
      page.on('requestfinished', (r) => {
        const from = asked.get(r.url());
        if (from) console.log(`   ${r.url().split('/').slice(-3).join('/')} ${from} to ${at()}`);
      });
      page.on('console', (m) => m.type() === 'error' && console.log(`   ${at()} ${m.text().split('\n')[0]}`));
      await page.goto(`${app.url}/#journey/${id}/video`);
      console.log(`== ${name}`);
      const result = await Promise.race([
        page.getByText('Preview ready.').waitFor({ state: 'attached', timeout: 90_000 }).then(() => 'ready', () => 'time out'),
        page.getByText('Preview not loaded').waitFor({ timeout: 90_000 }).then(() => 'failed', () => 'time out'),
      ]);
      const seen = await page.evaluate(() => {
        const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
        const names = gl?.getExtension('WEBGL_debug_renderer_info');
        return [(window as unknown as { counts: { draws: number } }).counts.draws, gl?.getParameter(names?.UNMASKED_RENDERER_WEBGL ?? 0), navigator.hardwareConcurrency];
      });
      console.log(`== ${name}: ${result} at ${at()} s, draws, graphics, cores: ${seen.join(' | ')}`);
      await browser.close();
    }
  } finally {
    await app.stop();
  }
});
