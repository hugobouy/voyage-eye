import { defineConfig } from '@playwright/test';

// Only Chromium: the export needs an H.264 encoder. It draws WebGL without a graphics card.
export default defineConfig({
  testMatch: '*.spec.ts',
  outputDir: '../node_modules/.cache/playwright',
  // A test that only passes the second time is a problem to look at.
  retries: 0,
  // About 15 seconds on a laptop. Machines without a graphics card can be much slower.
  timeout: 180_000,
  expect: { timeout: 15_000 },
  // Each worker starts its own copy of the app, with its own journeys. Half of the processor's cores, as Playwright does.
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  use: {
    browserName: 'chromium',
    locale: 'en-GB',
    viewport: { width: 1280, height: 900 },
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
  },
});
