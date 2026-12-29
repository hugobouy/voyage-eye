import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { ALL_FORMATS, EncodedPacketSink, FilePathSource, Input } from 'mediabunny';
import { startApp } from './app.ts';

// What a new user does after `npm run setup`, in Google Chrome and with the real timetables and map. Run by the workflow
// "Install": see docs/in-depth/testing.md. Everything it leaves for people to look at is in RESULTS.

const RESULTS = join(import.meta.dirname, '../../node_modules/.cache/clean-install-results');
/** The short length for one leg. */
const SECONDS = 6;
const FPS = 30;
/** Without a graphics card, a frame can take seconds. */
const EXPORT_LIMIT = 12 * 60_000;

test('find a train, export its video, add a ferry, start again', async ({ page, browser }) => {
  await mkdir(RESULTS, { recursive: true });
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    problems.push(message.text());
    console.log(`Error in the page: ${message.text()}`);
  });
  page.on('requestfailed', (request) => {
    const reason = request.failure()?.errorText;
    // The page gives up the pictures of a map that it no longer shows.
    if (reason !== 'net::ERR_ABORTED') console.log(`Not loaded: ${request.url()}, ${reason}`);
  });

  const app = await startApp(join(RESULTS, `start-${Date.now()}.log`));
  try {
    await page.goto(app.url);
    console.log(`Graphics: ${await graphicsOf(page)}`);
    for (const format of ['3840x2160 60', '1920x1080 30']) console.log(await encodersOf(page, format));

    await test.step('find a train and add it', async () => {
      await page.getByRole('button', { name: 'Add a journey' }).click();
      const form = page.getByRole('form', { name: 'Find a train' });
      await form.getByLabel('Date of departure').fill(todayInFrance());
      await enterStation(form, 'Departure station', 'Paris Gare de Lyon, France');
      await enterStation(form, 'Arrival station', 'Lyon Part-Dieu, France');
      await form.getByRole('button', { name: 'Find trains' }).click();
      await page
        .getByRole('button', { name: /^Save / })
        .first()
        .click();
    });

    await test.step('see its route', async () => {
      await expect(page.getByRole('heading', { level: 2, name: 'Paris Gare de Lyon to Lyon Part-Dieu' })).toBeVisible();
      await expect(shown(page, /^4[0-4]\d km by rail$/)).toBeVisible();
      await page.screenshot({ path: join(RESULTS, 'route.png') });
    });

    const file = join(RESULTS, 'train.mp4');
    await test.step('export its video', async () => {
      await page.getByRole('button', { name: 'Make the video' }).click();
      await expect(page.getByText('Preview ready.')).toBeAttached();
      await page.getByText(`${SECONDS} s`, { exact: true }).click();
      await page.getByRole('combobox', { name: 'Size' }).selectOption('1080p (1920 × 1080)');
      await page.getByRole('combobox', { name: 'Frames per second' }).selectOption(String(FPS));
      const started = Date.now();
      const downloading = page.waitForEvent('download', { timeout: EXPORT_LIMIT });
      const failing = page.getByText('Video not exported', { exact: true }).waitFor({ timeout: EXPORT_LIMIT });
      await page.getByRole('button', { name: 'Export video' }).click();
      const download = await Promise.race([downloading, failing]);
      if (!download) throw new Error('The page says that the video was not exported');
      console.log(`Exported in ${Math.round((Date.now() - started) / 1000)} s`);
      await download.saveAs(file);
      await expect(page.getByText('Video exported', { exact: true })).toBeVisible();
      await page.screenshot({ path: join(RESULTS, 'video.png') });
    });

    await test.step('the file is a whole video', async () => {
      expect(await describeVideo(file)).toEqual({
        width: 1920,
        height: 1080,
        codec: 'avc',
        frames: SECONDS * FPS,
        seconds: SECONDS,
      });
    });

    await test.step('and shows a map that moves', async () => {
      const player = await browser.newPage();
      const frames = await lookAt(player, file, [0.1, 1.5, 2.5, 3.5, 5.8]);
      await player.close();
      // A plain picture has one colour, and a map without its route or texts a few dozen.
      for (const { seconds, colours } of frames) expect(colours, `colours at ${seconds} s`).toBeGreaterThan(100);
      const pictures = new Set(frames.map(({ pixels }) => pixels));
      expect(pictures.size, 'different pictures').toBe(frames.length);
    });

    await test.step('add a ferry by hand', async () => {
      await page.goto(app.url);
      await page.getByRole('button', { name: 'Add a journey' }).click();
      await page.getByRole('tab', { name: 'Enter by hand' }).click();
      const form = page.getByRole('form', { name: 'Enter by hand' });
      await form.getByText('Ferry', { exact: true }).click();
      await form.getByLabel('Date of departure').fill(todayInFrance());
      await form.getByRole('textbox', { name: 'Ferry name or number' }).fill('Ulysses');
      await enterStation(form, 'Departure port', 'Holyhead Port, United Kingdom');
      await enterStation(form, 'Arrival port', 'Dublin Port, Ireland');
      await form.getByRole('button', { name: 'Save journey' }).click();
      await expect(shown(page, /^About 1\d\d km$/)).toBeVisible();
      await page.screenshot({ path: join(RESULTS, 'ferry.png') });
    });
    expect(problems, 'errors in the page').toEqual([]);
  } finally {
    await app.stop();
  }

  await test.step('stopped with Ctrl-C and started again, the app still has both journeys', async () => {
    const again = await startApp(join(RESULTS, `start-${Date.now()}.log`));
    try {
      await page.goto(again.url);
      await expect(page.getByRole('link', { name: /Paris Gare de Lyon to Lyon Part-Dieu/ })).toBeVisible();
      await expect(page.getByRole('link', { name: /Holyhead Port to Dublin Port/ })).toBeVisible();
      await page.screenshot({ path: join(RESULTS, 'journeys.png') });
    } finally {
      await again.stop();
    }
  });
});

/** The timetable saved today has the trains of today. The machine may be in another time zone. */
const todayInFrance = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });

const shown = (page: Page, text: RegExp): Locator => page.getByText(text).filter({ visible: true });

async function enterStation(form: Locator, label: string, name: string) {
  const field = form.getByRole('combobox', { name: label });
  await field.pressSequentially(name.split(',')[0] as string);
  await form.page().getByRole('option', { name, exact: true }).click();
  await expect(field).toHaveValue(name);
}

const graphicsOf = (page: Page) =>
  page.evaluate(() => {
    const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
    const names = gl?.getExtension('WEBGL_debug_renderer_info');
    return gl && names ? String(gl.getParameter(names.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  });

/** Which H.264 encoders the browser has for such a video. */
const encodersOf = (page: Page, format: string) =>
  page.evaluate(async (format) => {
    const [width = 0, height = 0, framerate = 0] = format.split(/[x ]/).map(Number);
    const answers = (['prefer-hardware', 'prefer-software'] as const).map(async (hardwareAcceleration) => {
      const config = { codec: 'avc1.640034', width, height, framerate, hardwareAcceleration };
      return `${hardwareAcceleration} ${(await VideoEncoder.isConfigSupported(config)).supported}`;
    });
    return `Encoders for ${format}: ${(await Promise.all(answers)).join(', ')}`;
  }, format);

async function describeVideo(file: string) {
  using input = new Input({ formats: ALL_FORMATS, source: new FilePathSource(file) });
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error('No video in the file');
  let frames = 0;
  for await (const _ of new EncodedPacketSink(track).packets()) frames++;
  return {
    width: track.displayWidth,
    height: track.displayHeight,
    codec: track.codec,
    frames,
    seconds: Number((await input.computeDuration()).toFixed(3)),
  };
}

/** Plays the file in the browser, and also saves each picture. */
async function lookAt(page: Page, file: string, moments: number[]) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.setContent('<body style="margin:0"><input type="file" hidden><video muted></video>');
  await page.locator('input').setInputFiles(file);
  const frames = [];
  for (const seconds of moments) {
    const seen = await page.evaluate(async (seconds) => {
      const video = document.querySelector('video') as HTMLVideoElement;
      const [chosen] = document.querySelector('input')?.files ?? [];
      if (!video.src && chosen) video.src = URL.createObjectURL(chosen);
      await new Promise((resolve, reject) => {
        video.onseeked = resolve;
        video.onerror = () => reject(new Error(video.error?.message));
        video.currentTime = seconds;
      });
      const small = new OffscreenCanvas(480, 270);
      const context = small.getContext('2d') as OffscreenCanvasRenderingContext2D;
      context.drawImage(video, 0, 0, small.width, small.height);
      const { data } = context.getImageData(0, 0, small.width, small.height);
      const colours = new Set(new Uint32Array(data.buffer)).size;
      return { colours, pixels: data.join() };
    }, seconds);
    await page.screenshot({ path: join(RESULTS, `frame-${seconds}s.png`) });
    frames.push({ seconds, ...seen });
  }
  return frames;
}
