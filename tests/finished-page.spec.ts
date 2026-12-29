import { expect, test } from '@playwright/test';
import type { SavedJourney } from '../src/core/api.ts';
import { startApp } from './app.ts';
import { replaceInternet } from './internet.ts';

// The page as `npm start` serves it: built, and with a policy that lets the browser load and run little else. The other
// tests use the page of Vite, which has no such policy.

let app: Awaited<ReturnType<typeof startApp>>;
test.beforeAll(async () => {
  app = await startApp({ isBuilt: true });
});
test.afterAll(() => app?.close());

test('the finished page shows the map and the video, and the browser refuses nothing', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  const blocked = await replaceInternet(page);
  await page.addInitScript(() => localStorage.setItem('voyage-eye-settings', JSON.stringify({ theme: 'dark' })));

  const data = {
    mode: 'bus',
    serviceDate: '2026-12-17',
    stationIds: ['trainline:1', 'trainline:2'],
    serviceName: 'Bus 1',
  };
  const journey = (await (await page.request.post(`${app.url}api/journeys`, { data })).json()) as SavedJourney;
  await page.goto(`${app.url}#journey/${journey.id}`);
  // Set by the small script written in the page itself.
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('region', { name: 'Map of the route' })).toBeVisible();
  await page.getByRole('button', { name: 'Make the video' }).click();
  await expect(page.getByText('Preview ready.')).toBeAttached();

  expect(blocked, 'requests to the internet').toEqual([]);
  expect(problems, 'errors in the page').toEqual([]);
});
