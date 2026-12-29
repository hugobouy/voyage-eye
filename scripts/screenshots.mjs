// Makes the pictures of the README, docs/media/*.webp, with invented journeys. Look at the results before keeping them.
// Usage: start a copy of the app with a data folder that has the timetables but no journeys, on another port:
//   VOYAGE_EYE_DATA=<folder> VOYAGE_EYE_PORT=6173 npm start
// then: node scripts/screenshots.mjs http://127.0.0.1:6173
// It adds three journeys there, so it refuses a folder that already has some. Needs the internet, for the map.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const address = process.argv[2];
if (!address) {
  console.error('Usage: node scripts/screenshots.mjs <address of a copy of the app without journeys>');
  process.exit(2);
}
const { journeys } = await (await fetch(new URL('/api/journeys', address))).json();
if (journeys.length > 0) {
  console.error('This copy of the app already has journeys. Start one with a data folder that has none.');
  process.exit(1);
}

const media = join(import.meta.dirname, '../docs/media');
await mkdir(media, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 750 },
    deviceScaleFactor: 1.5,
    colorScheme: 'light',
    locale: 'en-GB',
  });
  // Turns the pictures into WebP files, so that no other tool is needed. The page of the app may not load them.
  const converter = await browser.newPage();
  page.setDefaultTimeout(60_000);
  // This Chromium cannot encode H.264 with the graphics card, as an ordinary browser does, so the page would refuse to export.
  await page.addInitScript(() => {
    const { isConfigSupported } = VideoEncoder;
    VideoEncoder.isConfigSupported = (config) =>
      isConfigSupported.call(VideoEncoder, { ...config, hardwareAcceleration: 'prefer-software' });
  });
  await page.goto(address);

  await openPanel();
  await findTrains('2026-06-20', 'Madrid Atocha', 'Barcelona Sants');
  await saveFirstTrain();
  await backToList();

  await openPanel();
  await enterFerry('2026-06-24', 'Holyhead Port', 'Dublin Port');
  await backToList();

  await openPanel();
  await findTrains('2026-03-14', 'Paris Gare de Lyon', 'Marseille St-Charles');
  await page
    .getByRole('button', { name: 'Find trains' })
    .evaluate((button) => button.scrollIntoView({ block: 'start' }));
  await take('search');
  await saveFirstTrain();
  await take('route');

  await page.getByRole('button', { name: 'Make the video' }).click();
  await page.getByText('Preview ready.').waitFor({ state: 'attached' });
  await page.getByRole('slider').first().press('End');
  await take('video');
  await backToList();
  await take('journeys', 520);

  async function openPanel() {
    await page.getByRole('button', { name: 'Add a journey' }).click();
  }

  async function findTrains(date, from, to) {
    await page.getByRole('tab', { name: 'Find a train' }).click();
    const form = page.getByRole('form', { name: 'Find a train' });
    await form.getByLabel('Date of departure').fill(date);
    await chooseStation(form, 'Departure station', from);
    await chooseStation(form, 'Arrival station', to);
    await form.getByRole('button', { name: 'Find trains' }).click();
    await page.getByText(/\d+ trains?$/).waitFor();
  }

  async function chooseStation(form, label, name) {
    const field = form.getByRole('combobox', { name: label });
    // The form keeps the search before.
    await field.fill('');
    await field.pressSequentially(name);
    await page.getByRole('option').filter({ hasText: name }).first().click();
  }

  async function saveFirstTrain() {
    await page.getByRole('button', { name: /^Save/ }).first().click();
    await page
      .getByText(/km by rail/)
      .first()
      .waitFor();
  }

  async function enterFerry(date, from, to) {
    await page.getByRole('tab', { name: 'Enter by hand' }).click();
    const form = page.getByRole('form', { name: 'Enter by hand' });
    await form.getByText('Ferry', { exact: true }).click();
    await form.getByLabel('Date of departure').fill(date);
    await form.getByRole('textbox', { name: 'Ferry name or number' }).fill('Ferry');
    await chooseStation(form, 'Departure port', from);
    await chooseStation(form, 'Arrival port', to);
    await form.getByRole('button', { name: 'Save journey' }).click();
    await page
      .getByText(/^About \d+ km$/)
      .first()
      .waitFor();
  }

  async function backToList() {
    await page.getByRole('button', { name: /^Back to/ }).click();
  }

  async function take(name, height = 750) {
    await page.mouse.move(0, 0);
    // The map moves and loads for a moment.
    await page.waitForTimeout(5000);
    const png = await page.screenshot({ clip: { x: 0, y: 0, width: 1200, height } });
    const bytes = await converter.evaluate(async (base64) => {
      const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      canvas.getContext('2d').drawImage(bitmap, 0, 0);
      const webp = await canvas.convertToBlob({ type: 'image/webp', quality: 0.85 });
      return [...new Uint8Array(await webp.arrayBuffer())];
    }, png.toString('base64'));
    await writeFile(join(media, `${name}.webp`), new Uint8Array(bytes));
    console.log(`${name}.webp: ${Math.round(bytes.length / 1000)} kB`);
  }
} finally {
  await browser.close();
}
