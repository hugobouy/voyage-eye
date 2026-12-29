import { defineConfig } from '@playwright/test';

// Google Chrome as people have it, with the internet: unlike the tests of `npm run check`.
export default defineConfig({
  testMatch: 'clean-install.ts',
  outputDir: '../../node_modules/.cache/clean-install',
  // One test, which installs nothing itself. Without a graphics card, the video takes minutes.
  timeout: 18 * 60_000,
  expect: { timeout: 60_000 },
  retries: 0,
  use: {
    channel: 'chrome',
    launchOptions: { args: process.env.CHROME_OPTIONS ? process.env.CHROME_OPTIONS.split(' ') : [] },
    locale: 'en-GB',
    viewport: { width: 1280, height: 900 },
    actionTimeout: 60_000,
    screenshot: 'on',
  },
});
