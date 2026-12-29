// Makes the files of the teaser in exports/teaser, in a browser without a window. Run prepare.ts first.
// Usage: node experiments/teaser/render.ts draft | final | clip | sheet <video> <start> <end> <step> <columns>
import { chromium, type Page } from '@playwright/test';
import { createServer } from 'vite';
import type { Tasks } from './main.ts';
import { TEASER } from './storyboard.ts';

const [what, ...details] = process.argv.slice(2);

/** Runs one of the tasks of main.ts in the page. */
const run = async <Name extends keyof Tasks>(page: Page, name: Name, ...values: Parameters<Tasks[Name]>) =>
  console.log(
    await page.evaluate(
      ([name, values]) =>
        (window as unknown as { teaser: Record<string, (...values: unknown[]) => unknown> }).teaser[name]?.(...values),
      [name, values] as const,
    ),
  );

const server = await createServer({ configFile: `${import.meta.dirname}/vite.config.ts`, root: import.meta.dirname });
await server.listen();
// With the graphics card, which a browser without a window does not use by itself.
const browser = await chromium.launch({
  args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
});
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(error.message));
  await page.goto('http://127.0.0.1:5175');
  await page.waitForFunction(() => 'teaser' in window);
  const start = performance.now();
  if (what === 'draft') {
    await run(page, 'video', 'draft.mp4', 960, 30);
    await run(page, 'sheet', 'draft.png', 'draft.mp4', TEASER.start, TEASER.end, 0.5, 6);
  } else if (what === 'final') {
    await run(page, 'video', 'teaser-4k.mp4', 3840, 60);
    await run(page, 'inspect', 'teaser-4k.mp4');
    // GitHub takes videos of at most 10 MB in a README.
    await run(page, 'video', 'teaser-1080p.mp4', 1920, 60, 1_950_000);
    await run(page, 'inspect', 'teaser-1080p.mp4');
    await run(page, 'sheet', 'contact-sheet.png', 'teaser-4k.mp4', TEASER.start, TEASER.end, 0.5, 6);
    await run(page, 'credits', 'credits.txt');
  } else if (what === 'clip') {
    await run(page, 'clip', 'clip.webp', 1280, 25, 0.65);
  } else if (what === 'sheet') {
    const [video, ...numbers] = details;
    const [from, to, step, columns] = numbers.map(Number) as [number, number, number, number];
    await run(page, 'sheet', 'sheet.png', video as string, from, to, step, columns);
  } else throw new Error('Say what to make: draft, final, clip or sheet');
  console.log(`${((performance.now() - start) / 1000).toFixed(0)} s`);
} finally {
  await browser.close();
  await server.close();
}
