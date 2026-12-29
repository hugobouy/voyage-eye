import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import type { SavedJourney } from '../src/core/api.ts';
import { LOOKS } from '../src/scene/looks.ts';
import { startApp } from './app.ts';
import { holdTile, replaceInternet } from './internet.ts';

// The main path, from an empty app to the start of an export. Things are found by their role and visible name, so that
// a change of layout does not break the test. What it does not cover is listed in CONTRIBUTING.md.

const LAND = { atlas: LOOKS.atlas.land, night: LOOKS.night.land, paper: LOOKS.paper.land };

let app: Awaited<ReturnType<typeof startApp>>;
test.beforeAll(async () => {
  app = await startApp();
});
test.afterAll(() => app?.close());

test('another website cannot show the page of the development server in a frame', async ({ request }) => {
  expect((await request.get(app.url)).headers()['content-security-policy']).toBe("frame-ancestors 'none'");
});

test('enter a journey, see its route, start the export', async ({ page }) => {
  // No help for the encoder here: without a graphics card, as on GitHub, the app must take the browser's own.
  const checkPage = await openApp(page);

  await test.step('enter a journey by hand', async () => {
    const form = await openNewForm(page);
    await form.getByLabel('Date of departure').fill('2026-12-17');
    await form.getByRole('textbox', { name: 'Train' }).fill('TER 1234');

    const departure = form.getByRole('combobox', { name: 'Departure station' });
    await departure.pressSequentially('lille');
    await choose(departure, 'Lille Flandres, France');

    // Two stations are called Lens. Leaving the field must not choose one of them, neither when the list is open...
    const arrival = form.getByRole('combobox', { name: 'Arrival station' });
    await arrival.pressSequentially('len');
    await expect(form.getByRole('option')).toHaveCount(2);
    await arrival.press('Tab');
    await expect(arrival).toHaveValue('len');
    // ...nor right after typing, when the list is still the one for the text before. A person needs about 100 ms
    // between two keys, and the search starts after 250 ms.
    await arrival.click();
    await expect(form.getByRole('option')).toHaveCount(2);
    await arrival.press('s');
    await page.waitForTimeout(100);
    await arrival.press('Tab');
    await expect(form.getByText('2 stations found.')).toBeAttached();
    await expect(arrival).toHaveValue('lens');
    await arrival.click();
    await choose(arrival, 'Lens, France');

    await form.getByRole('button', { name: 'Save journey' }).click();
  });

  await test.step('see its route, which opens by itself', async () => {
    await expect(page.getByRole('heading', { level: 2, name: 'Lille Flandres to Lens' })).toBeFocused();
    // The Belgian Lens has no railway near it in the fixture, so this also proves that the French one was saved.
    await expect(shownDistance(page, '29 km by rail')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Map of the route' })).toBeVisible();
  });

  await test.step('preview the video', async () => {
    await page.getByRole('button', { name: 'Make the video' }).click();
    await expect(page.getByText('Preview ready.')).toBeAttached();
    const picture = page.getByRole('img', { name: 'The video, from Lille Flandres to Lens' });
    await expect(picture).toBeVisible();
    expect(await countColours(picture)).toBeGreaterThan(2);
  });

  await test.step('start the export, then cancel it', async () => {
    await startAndCancelExport(page);
  });

  checkPage();
});

test('enter a ferry, see its indicative route', async ({ page }) => {
  const checkPage = await openApp(page);
  const form = await openNewForm(page);
  await form.getByText('Ferry', { exact: true }).click();
  await form.getByLabel('Date of departure').fill('2026-12-17');
  await form.getByRole('textbox', { name: 'Ferry name or number' }).fill('Ulysses');

  const departure = form.getByRole('combobox', { name: 'Departure port' });
  await departure.pressSequentially('holyhead');
  await choose(departure, 'Holyhead Port, United Kingdom');
  // A bus does not stop at a port, so the field must be empty, and not only look filled.
  await form.getByText('Bus', { exact: true }).click();
  await expect(form.getByRole('combobox', { name: 'Departure stop' })).toHaveValue('');
  await form.getByText('Ferry', { exact: true }).click();
  await departure.pressSequentially('holyhead');
  await choose(departure, 'Holyhead Port, United Kingdom');
  const arrival = form.getByRole('combobox', { name: 'Arrival port' });
  await arrival.pressSequentially('dublin');
  await choose(arrival, 'Dublin Port, Ireland');
  await form.getByRole('button', { name: 'Save journey' }).click();

  await expect(shownDistance(page, /^About 1\d\d km$/)).toBeVisible();
  await expect(page.getByText('Indicative line, not the real route')).toBeVisible();
  checkPage();
});

test('enter a train and its replacement bus, export them as one video', async ({ page }) => {
  await allowSoftwareEncoding(page);
  const checkPage = await openApp(page);

  await test.step('enter the train, then the bus as a second leg', async () => {
    const form = await openNewForm(page);
    await form.getByLabel('Date of departure').fill('2026-12-17');
    await form.getByRole('textbox', { name: 'Train' }).fill('TER 5678');
    await enterStation(form, 'Departure station', 'Lille Flandres, France');
    await enterStation(form, 'Arrival station', 'Lens, France');
    await form.getByRole('button', { name: 'Save journey' }).click();

    await page.getByRole('button', { name: 'Add a leg' }).click();
    const legForm = await openForm(page);
    await legForm.getByText('Bus', { exact: true }).click();
    await legForm.getByRole('textbox', { name: 'Bus line' }).fill('Bus 9');
    // The bus leaves from where the train arrived.
    await expect(legForm.getByRole('combobox', { name: 'Departure stop' })).toHaveValue('Lens');
    await enterStation(legForm, 'Arrival stop', 'Arras, France');
    await legForm.getByRole('button', { name: 'Save leg' }).click();
    await expect(page.getByRole('heading', { name: '2. Bus 9' })).toBeFocused();
  });

  const makeVideo = page.getByRole('button', { name: 'Make the video' });
  await test.step('see the route of each', async () => {
    await expect(page.getByRole('heading', { level: 2, name: 'Lille Flandres to Arras' })).toBeVisible();
    await expect(shownDistance(page, 'About 16 km')).toBeVisible();
    await page.getByRole('button', { name: 'Show on the map leg 1 (TER 5678)' }).click();
    await expectSelected(page, 'leg 1 (TER 5678)');
    await expect(shownDistance(page, '29 km by rail')).toBeVisible();
    await expect(makeVideo).toBeEnabled();
  });

  await test.step('change the order, and back', async () => {
    await page.getByRole('button', { name: 'Move leg 2 (Bus 9) up' }).click();
    await expect(page.getByRole('heading', { name: '1. Bus 9' })).toBeVisible();
    await expect(page.getByText(/^Starts at Lille Flandres, about \d+ km from Arras/)).toBeVisible();
    await page.getByRole('button', { name: 'Move leg 1 (Bus 9) down' }).click();
    await expect(page.getByRole('heading', { name: '2. Bus 9' })).toBeVisible();
  });

  await test.step('preview the whole journey, then start the export', async () => {
    await makeVideo.click();
    await expect(page.getByText('Preview ready.')).toBeAttached();
    expect(
      await countColours(page.getByRole('img', { name: 'The video, from Lille Flandres to Arras' })),
    ).toBeGreaterThan(2);
    // 8 seconds for one leg, 2 more for the other.
    await expect(page.getByText('0:10 of 0:10')).toBeVisible();
    // Carbon's slider can get stuck in the second half of the video.
    const slider = page.getByRole('slider', { name: 'Position in the video' });
    await slider.press('Shift+ArrowLeft');
    await slider.press('Shift+ArrowLeft');
    await expect(slider).toHaveAttribute('aria-valuenow', '480');
    await slider.press('ArrowRight');
    await expect(slider).toHaveAttribute('aria-valuenow', '486');
    await expectCredits(page, /1\. Lille .*\n2\. Lens to Arras/);
    await startAndCancelExport(page);
  });

  checkPage();
});

test('choose the size and speed of the file, save a still image', async ({ page }) => {
  await allowSoftwareEncoding(page, { largestWidth: 2560 });
  const checkPage = await openApp(page);
  const journey = await createJourney(page, 'Bus 6');
  await page.goto(`${app.url}#journey/${journey.id}/video`);
  await expect(page.getByText('Preview ready.')).toBeAttached();
  const exportButton = page.getByRole('button', { name: 'Export video' });
  const size = page.getByRole('combobox', { name: 'Size' });
  const speed = page.getByRole('combobox', { name: 'Frames per second' });

  await test.step('a smaller size is proposed when the browser cannot encode it, and never chosen for the user', async () => {
    await expect(page.getByText(/It can do 2560 × 1440 at 60 frames per second: choose that above/)).toBeVisible();
    await expect(exportButton).toBeDisabled();
    await expect(size).toHaveValue('3840x2160');
    await size.selectOption('1440p (2560 × 1440)');
    await expect(exportButton).toBeEnabled();
  });

  await test.step('the choices come back after loading the page again', async () => {
    await size.selectOption('1080p (1920 × 1080)');
    await speed.selectOption('30');
    await page.reload();
    await expect(size).toHaveValue('1920x1080');
    await expect(speed).toHaveValue('30');
    await expect(page.getByText(/^MP4, 1920 × 1080 at 30 frames per second\./)).toBeVisible();
  });

  await test.step('the still image has the chosen size', async () => {
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Save a still image' }).click(),
    ]);
    expect(file.suggestedFilename()).toBe('2026-12-17-bus-6-lille-flandres-lens-atlas.png');
    const png = await readFile(await file.path());
    // A PNG file starts with its width and height, after 16 bytes.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1920, 1080]);
    await expect(page.getByText('Image saved', { exact: true })).toBeVisible();
  });
  checkPage();
});

test('the map is not drawn without pause while it waits for a tile', async ({ page }) => {
  const checkPage = await openApp(page);
  await page.addInitScript(() => {
    // Read once after each drawing.
    const { readPixels } = WebGL2RenderingContext.prototype;
    Object.assign(window, { drawings: 0 });
    WebGL2RenderingContext.prototype.readPixels = function (...options: unknown[]) {
      (window as unknown as { drawings: number }).drawings++;
      return Reflect.apply(readPixels, this, options);
    };
  });
  const drawings = () => page.evaluate(() => (window as unknown as { drawings: number }).drawings);
  const sendTile = await holdTile(page);
  const journey = await createJourney(page, 'Bus 8');
  await page.goto(`${app.url}#journey/${journey.id}/video`);
  await page.reload();
  await expect.poll(drawings).toBeGreaterThan(0);

  // Without a graphics card, the processor draws, and drawing all the time leaves nothing to receive the tile.
  const before = await drawings();
  await page.waitForTimeout(1000);
  expect((await drawings()) - before).toBeLessThan(30);
  sendTile();
  await expect(page.getByText('Preview ready.')).toBeAttached();
  checkPage();
});

test('export pressed before the browser says it cannot encode', async ({ page }) => {
  await allowSoftwareEncoding(page, { largestWidth: 2560, isSlow: true });
  const checkPage = await openApp(page);
  const journey = await createJourney(page, 'Bus 7');
  await page.goto(`${app.url}#journey/${journey.id}/video`);

  await page.getByRole('button', { name: 'Export video' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await answerEncoder(page);

  const warning = page.getByText('This browser cannot export the video as chosen');
  await expect(warning).toBeVisible();
  await expect(page.locator(':focus')).toContainText('It can do 2560 × 1440 at 60 frames per second');
  await expect(page.getByRole('button', { name: 'Export video' })).toBeDisabled();
  await expect(page.getByText('Video not exported')).toBeHidden();
  checkPage();
});

test('via points stay with the leg they were placed on', async ({ page }) => {
  const blocked = await replaceInternet(page);
  const journey = await createJourney(page, 'Bus 1', 'Bus 2');
  await page.goto(`${app.url}#journey/${journey.id}`);
  const map = page.getByRole('region', { name: 'Map of the route' });
  const viaCounts = async () =>
    (await readJourney(page, journey.id)).legs.map((leg) => [leg.serviceName, leg.via.length]);

  await test.step('after the leg was moved, without having been chosen', async () => {
    await expectSelected(page, 'leg 1 (Bus 1)');
    await page.getByRole('button', { name: 'Move leg 1 (Bus 1) down' }).click();
    await expectSelected(page, 'leg 2 (Bus 1)');
    await map.click({ position: { x: 100, y: 100 } });
    await expect.poll(viaCounts).toEqual([
      ['Bus 2', 0],
      ['Bus 1', 1],
    ]);
  });

  await test.step('and the form counts those not saved yet', async () => {
    await page.route('**/via', (route) => route.fulfill({ status: 500, body: '' }));
    await map.click({ position: { x: 200, y: 200 } });
    await expect(page.getByText('Via points not saved', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Change leg 2 (Bus 1)' }).click();
    const form = page.getByRole('form', { name: 'Enter by hand' });
    await form.getByText('Train', { exact: true }).click();
    await expect(form.getByText(/^Saving removes the 2 via points of this leg/)).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.unroute('**/via');
  });

  await test.step('but not when it was changed in another tab, which the page then shows', async () => {
    const bus = (await readJourney(page, journey.id)).legs[1];
    const changed = await page.request.put(`${app.url}api/journeys/${journey.id}/legs/${bus?.id}`, {
      data: { ...busFrom('trainline:2', 'trainline:4'), serviceName: 'Bus 3' },
    });
    expect(changed.ok()).toBe(true);
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(
      page.getByText('The journey was changed in another tab. It is now shown as it is saved.'),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: '2. Bus 3' })).toBeVisible();
    expect(await viaCounts()).toEqual([
      ['Bus 2', 0],
      ['Bus 3', 0],
    ]);
  });

  await test.step('and also when only the video was changed here', async () => {
    const bus = (await readJourney(page, journey.id)).legs[1];
    await page.request.delete(`${app.url}api/journeys/${journey.id}/legs/${bus?.id}`);
    await page.getByRole('tab', { name: 'Video' }).click();
    await page.getByText('Night', { exact: true }).click();
    await expect(page.getByText('Journey changed', { exact: true })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Night', exact: true })).toBeChecked();
    await page.getByRole('tab', { name: 'Route' }).click();
    // The only leg has no number.
    await expect(page.getByRole('heading', { name: 'Bus 2', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Bus 3' })).toHaveCount(0);
  });
  expect(blocked, 'requests to the internet').toEqual([]);
});

test('a click on the card of a leg shows it, and has its via points', async ({ page }) => {
  const checkPage = await openApp(page);
  const journey = await createJourney(page, 'Bus 1', 'Bus 2', 'Bus 3');
  await page.goto(`${app.url}#journey/${journey.id}`);
  const map = page.getByRole('region', { name: 'Map of the route' });
  const cards = page
    .getByRole('list', { name: /legs/ })
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading') });
  const cardOf = (name: string) => cards.filter({ has: page.getByRole('heading', { name, exact: true }) });
  await expectSelected(page, 'leg 1 (Bus 1)');

  await test.step('from its text, but not from what has its own use', async () => {
    await cardOf('2. Bus 2').getByText('17 December 2026').click();
    await expectSelected(page, 'leg 2 (Bus 2)');
    await cardOf('3. Bus 3').getByRole('button', { name: 'Change leg 3 (Bus 3)' }).click();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expectSelected(page, 'leg 2 (Bus 2)');
    await cardOf('1. Bus 1').getByRole('button', { name: 'Remove leg 1 (Bus 1)' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await expectSelected(page, 'leg 2 (Bus 2)');
  });

  await test.step('and not at the end of selecting its text', async () => {
    const box = await cardOf('3. Bus 3').getByText('17 December 2026').boundingBox();
    if (!box) throw new Error('No date');
    await page.mouse.move(box.x + 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 80, box.y + box.height / 2, { steps: 4 });
    await page.mouse.up();
    expect(await page.evaluate(() => String(getSelection()))).not.toBe('');
    await expectSelected(page, 'leg 2 (Bus 2)');
    await page.evaluate(() => getSelection()?.removeAllRanges());
  });

  await test.step('via points are inside the card, and can be removed there', async () => {
    const card = cardOf('2. Bus 2');
    await map.click({ position: { x: 300, y: 200 } });
    await expect(card.getByText(/^Via point 1, between/)).toBeVisible();
    await map.click({ position: { x: 500, y: 300 } });
    await expect(card.getByText(/^Via point 2, between/)).toBeVisible();
    await expect(card.getByRole('heading', { name: 'Via points of leg 2 (Bus 2)' })).toBeVisible();

    await cardOf('1. Bus 1').getByText('17 December 2026').click();
    await expectSelected(page, 'leg 1 (Bus 1)');
    await expect(card.getByText('2 via points', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Remove via point/ })).toHaveCount(0);

    await card.getByText('2 via points', { exact: true }).click();
    const remove = card.getByRole('button', { name: /^Remove via point/ });
    await expect(remove).toHaveCount(2);
    await remove.first().click();
    await expect(remove).toHaveCount(1);
    await expect(remove).toBeFocused();
    await remove.click();
    await expect(page.getByRole('heading', { name: 'Not the right line? For leg 2 (Bus 2)' })).toBeFocused();
    await expect.poll(async () => (await readJourney(page, journey.id)).legs[1]?.via).toEqual([]);
  });
  checkPage();
});

test('the list gives the distance once the route was found, and the new one after a via point', async ({ page }) => {
  const blocked = await replaceInternet(page);
  const journey = await createJourney(page, 'Bus 6', 'Bus 7');
  await page.goto(app.url);
  const item = tileOf(page, journey.id);
  await expect(item.getByText('17 December 2026, route not found yet', { exact: true })).toBeVisible();
  const paths: string[] = [];
  page.on('request', (request) => request.url().endsWith('/path') && paths.push(request.url()));

  await item.click();
  await expect(page.getByRole('button', { name: 'Make the video' })).toBeEnabled();
  await page.getByRole('button', { name: 'Back to journeys' }).click();
  // Twice the 29 km from Lille to Lens.
  await expect(item.getByText('17 December 2026, about 58 km', { exact: true })).toBeVisible();
  await expect(item).toBeFocused();
  expect(paths).toHaveLength(2);

  await item.click();
  await expect(page.getByRole('button', { name: 'Make the video' })).toBeEnabled();
  await page.getByRole('region', { name: 'Map of the route' }).click({ position: { x: 100, y: 100 } });
  await expect(page.getByRole('button', { name: 'Make the video' })).toBeEnabled();
  await expect.poll(async () => (await readJourney(page, journey.id)).legs[0]?.sketch?.line.length).toBeGreaterThan(2);
  await page.getByRole('button', { name: 'Back to journeys' }).click();
  await expect(item.getByText(/, about (?!58 )\d+ km$/)).toBeVisible();
  expect(blocked, 'requests to the internet').toEqual([]);
});

test('the list gives the distance of a route found after the user went back', async ({ page }) => {
  const blocked = await replaceInternet(page);
  const journey = await createJourney(page, 'Bus 8', 'Bus 9');
  await page.goto(app.url);
  const item = tileOf(page, journey.id);
  const noDistance = item.getByText('17 December 2026, route not found yet', { exact: true });
  await expect(noDistance).toBeVisible();
  const answer = Promise.withResolvers<void>();
  let asked = 0;
  await page.route('**/path', async (route) => {
    asked += 1;
    await answer.promise;
    await route.continue();
  });
  await item.click();
  await expect.poll(() => asked).toBe(2);
  await page.getByRole('button', { name: 'Back to journeys' }).click();
  await expect(noDistance).toBeVisible();
  let lists = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/journeys?')) lists += 1;
  });
  answer.resolve();
  await expect(item.getByText('17 December 2026, about 58 km', { exact: true })).toBeVisible();
  expect(lists).toBe(1);
  expect(blocked, 'requests to the internet').toEqual([]);
});

test('the panel to add a journey keeps what was typed, and gives the focus back', async ({ page }) => {
  const checkPage = await openApp(page);
  const journey = await createJourney(page, 'Bus 10');
  await page.reload();
  const add = page.getByRole('button', { name: 'Add a journey' });
  const panel = page.getByRole('dialog', { name: 'Add a journey' });
  const form = await openNewForm(page);
  const name = form.getByRole('textbox', { name: 'Train' });
  const departure = form.getByRole('combobox', { name: 'Departure station' });
  const expectTyped = async () => {
    await expect(name).toHaveValue('TER 4321');
    await expect(departure).toHaveValue('Lille Flandres, France');
  };
  await name.fill('TER 4321');
  await enterStation(form, 'Departure station', 'Lille Flandres, France');

  await test.step('when it is closed with Escape, from a field', async () => {
    const arrival = form.getByRole('combobox', { name: 'Arrival station' });
    await arrival.pressSequentially('len');
    await expect(panel.getByRole('option')).toHaveCount(2);
    await arrival.press('Escape');
    await expect(panel.getByRole('option')).toHaveCount(0);
    await expect(panel).toBeVisible();
    await departure.focus();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(add).toBeFocused();
    await add.click();
    await expectTyped();
    await expect(arrival).toHaveValue('len');
  });

  await test.step('with a click beside it, but not at the end of selecting its text', async () => {
    const title = await panel.getByRole('heading', { name: 'Add a journey' }).boundingBox();
    if (!title) throw new Error('No title');
    await page.mouse.move(title.x + title.width - 2, title.y + title.height / 2);
    await page.mouse.down();
    await page.mouse.move(100, 300, { steps: 4 });
    await page.mouse.up();
    await expect(panel).toBeVisible();
    await page.mouse.click(100, 300);
    await expect(panel).toBeHidden();
    await expect(add).toBeFocused();
    await add.click();
    await expectTyped();
  });

  await test.step('when another journey is opened and left', async () => {
    await panel.getByRole('button', { name: 'Close' }).click();
    await expect(add).toBeFocused();
    await tileOf(page, journey.id).click();
    await page.getByRole('button', { name: 'Back to journeys' }).click();
    await expect(tileOf(page, journey.id)).toBeFocused();
    await add.click();
    await expectTyped();
  });

  await test.step('when "Back" opens a journey behind it', async () => {
    await page.goBack();
    await expect(page.getByRole('heading', { level: 2, name: 'Lille Flandres to Lens' })).toBeFocused();
    await expect(panel).toBeHidden();
    await page.getByRole('button', { name: 'Back to journeys' }).click();
  });

  await test.step('but it stays open while a journey is being saved', async () => {
    await add.click();
    await form.getByLabel('Date of departure').fill('2026-12-17');
    const arrival = form.getByRole('combobox', { name: 'Arrival station' });
    await arrival.fill('');
    await enterStation(form, 'Arrival station', 'Lens, France');
    const answer = Promise.withResolvers<void>();
    await page.route('**/api/journeys', async (route) => {
      await answer.promise;
      await route.continue();
    });
    await form.getByRole('button', { name: 'Save journey' }).click();
    await expect(form.getByRole('button', { name: 'Saving…' })).toBeVisible();
    await panel.getByRole('button', { name: 'Close' }).click();
    // The browser lets a page refuse to close its dialog only once in a row.
    await page.keyboard.press('Escape');
    await page.mouse.click(100, 300);
    await page.keyboard.press('Escape');
    // A link does not leave it either.
    await panel.getByRole('tab', { name: 'Find a train' }).click();
    await panel.getByRole('link', { name: 'What is covered' }).click();
    await expect(page.getByRole('heading', { name: 'What is covered' })).toHaveCount(0);
    await expect(panel).toBeVisible();
    answer.resolve();
    await expect(page.getByRole('heading', { level: 2, name: 'Lille Flandres to Lens' })).toBeFocused();
    await expect(panel).toBeHidden();
  });
  checkPage();
});

test('what is being entered stays in sight in a low window', async ({ page }) => {
  const checkPage = await openApp(page);
  await page.setViewportSize({ width: 1440, height: 600 });
  const form = await openNewForm(page);
  const panel = page.getByRole('dialog', { name: 'Add a journey' });
  const arrival = form.getByRole('combobox', { name: 'Arrival station' });
  await arrival.pressSequentially('len');
  await expect(panel.getByRole('option')).toHaveCount(2);
  await arrival.press('Escape');
  await panel.evaluate((element) => element.scrollTo(0, 0));
  await expect(arrival).not.toBeInViewport({ ratio: 1 });
  await arrival.press('ArrowDown');
  await expect(page.getByRole('listbox')).toBeInViewport({ ratio: 1 });
  await arrival.press('Escape');

  // Going back up, nothing must stop behind the title of the panel, which stays at the top.
  await page.setViewportSize({ width: 1440, height: 700 });
  await panel.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await form.getByRole('button', { name: 'Save journey' }).focus();
  const title = await page.getByRole('heading', { name: 'Add a journey' }).boundingBox();
  const date = form.getByLabel('Date of departure');
  while (!(await date.evaluate((field) => field === document.activeElement))) {
    await page.keyboard.press('Shift+Tab');
    const top = await page.evaluate(() => document.activeElement?.getBoundingClientRect().top);
    expect(top).toBeGreaterThan((title?.y ?? 0) + (title?.height ?? 0));
  }
  checkPage();
});

test('deleting journeys moves the focus, and the last one leaves an empty list', async ({ page }) => {
  const checkPage = await openApp(page);
  // Only this test needs a list without the journeys of the others.
  const { journeys } = (await (await page.request.get(`${app.url}api/journeys`)).json()) as {
    journeys: SavedJourney[];
  };
  for (const { id } of journeys) await page.request.delete(`${app.url}api/journeys/${id}`);
  await page.reload();
  await expect(page.getByText(/^No journeys yet/)).toBeVisible();
  const first = await createJourney(page, 'Bus 11');
  const second = await createJourney(page, 'Bus 12');
  await page.reload();
  await expect(page.getByRole('link', { name: /Bus 1[12]/ })).toHaveCount(2);

  const deleteButton = ({ id }: SavedJourney) => page.locator(`[id="delete-${id}"]`);
  const dialog = page.getByRole('dialog', { name: 'Delete this journey?' });
  await test.step('the button to delete is seen under the pointer, or with the focus', async () => {
    const place = deleteButton(first).locator('xpath=ancestor::div[contains(@class, "journey-tile__delete")]');
    await expect(place).toHaveCSS('opacity', '0');
    await tileOf(page, first.id).hover();
    await expect(place).toHaveCSS('opacity', '1');
    await page.getByRole('heading', { name: 'Your journeys' }).hover();
    await expect(place).toHaveCSS('opacity', '0');
    await tileOf(page, first.id).focus();
    await expect(place).toHaveCSS('opacity', '1');
  });
  await deleteButton(first).click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(deleteButton(first)).toBeFocused();
  await deleteButton(first).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(deleteButton(second)).toBeFocused();
  await deleteButton(second).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText(/^No journeys yet/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your journeys' })).toBeFocused();
  checkPage();
});

test('says so when a leg is added although "Cancel" was pressed', async ({ page }) => {
  const blocked = await replaceInternet(page);
  const journey = await createJourney(page, 'Bus 1');
  await page.goto(`${app.url}#journey/${journey.id}`);
  const answer = Promise.withResolvers<void>();
  await page.route('**/legs', async (route) => {
    await answer.promise;
    await route.continue();
  });
  await page.getByRole('button', { name: 'Add a leg' }).click();
  const form = await openForm(page);
  await form.getByText('Bus', { exact: true }).click();
  await form.getByRole('textbox', { name: 'Bus line' }).fill('Bus 2');
  await enterStation(form, 'Arrival stop', 'Arras, France');
  await form.getByRole('button', { name: 'Save leg' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  answer.resolve();
  await expect(page.getByRole('heading', { name: '2. Bus 2' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Bus 2 was already being saved' })).toBeVisible();
  expect(blocked, 'requests to the internet').toEqual([]);
});

test('length, colour of the route and texts change the video, and come back', async ({ page }) => {
  const checkPage = await openApp(page);
  const journey = await createJourney(page, 'Bus 6');
  await page.goto(`${app.url}#journey/${journey.id}/video`);
  const choice = (name: string) => page.getByRole('radio', { name, exact: true });
  const video = async () => (await readJourney(page, journey.id)).video;
  await expect(page.getByText('0:08 of 0:08')).toBeVisible();

  await test.step('the preview stays at its end when the length changes', async () => {
    await page.getByText('12 s', { exact: true }).click();
    await expect(page.getByText('0:12 of 0:12')).toBeVisible();
    await page.getByText('6 s', { exact: true }).click();
    await expect(page.getByText('0:06 of 0:06')).toBeVisible();
  });

  await test.step('the colour stays between light looks, and not from a light one to a dark one', async () => {
    await expect(choice('Deep red, as in Atlas')).toBeChecked();
    // Only the colour itself can be seen, and its name when the pointer is on it.
    await page.getByTitle('Blue', { exact: true }).click();
    await page.getByText('Paper', { exact: true }).click();
    await expect(choice('Blue')).toBeChecked();
    await expect.poll(video).toEqual({ length: 'short', look: 'paper', routeColour: 'blue' });
    await page.getByText('Night', { exact: true }).click();
    await expect(choice('Yellow, as in Night')).toBeChecked();
    await expect.poll(video).toEqual({ length: 'short', look: 'night' });
    await page.getByTitle('Mint', { exact: true }).click();
  });

  await test.step('all come back', async () => {
    await page.getByText('Distance', { exact: true }).click();
    await expectCredits(page, /17 December 2026/);
    await page.getByText('Date', { exact: true }).click();
    await expectCredits(page, /^(?![\s\S]*17 December 2026)/);
    await page.reload();
    await expect(choice('Short, 6 seconds')).toBeChecked();
    await expect(choice('Mint')).toBeChecked();
    for (const [name, isShown] of [
      ['Date', false],
      ['Train, ferry or bus', true],
      ['Distance', false],
      ['“Made with Voyage Eye”', true],
    ] as const) {
      await expect(page.getByRole('checkbox', { name })).toBeChecked({ checked: isShown });
    }
    expect((await video())?.hiddenTexts).toEqual(['date', 'distance']);
    await expect(page.getByText('Preview ready.')).toBeAttached();
  });

  checkPage();
});

test('settings change the whole app at once, and stay after a reload', async ({ page }) => {
  const checkPage = await openApp(page);
  const journey = await createJourney(page, 'Bus 1');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(`${app.url}#journey/${journey.id}/video`);
  await expectCredits(page, /17 December 2026.*\n.*about 29 km/);

  const openSettings = page.getByRole('button', { name: 'Settings' });
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await openSettings.click();
  await expect(dialog.getByRole('radio', { name: '12 September 2026' })).toBeFocused();
  await expect(dialog.getByRole('radio', { name: 'System' })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(openSettings).toBeFocused();
  await openSettings.click();
  await dialog.getByText('Dark', { exact: true }).click();
  await dialog.getByText('September 12, 2026').click();
  await dialog.getByText('Miles').click();
  await page.keyboard.press('Escape');
  await expect(openSettings).toBeFocused();

  const expectChosen = async () => {
    await expectCredits(page, /December 17, 2026.*\n.*about 18 mi/);
    await expect(shownDistance(page, 'December 17, 2026, about 18 mi')).toBeVisible();
    await expect.poll(() => backgroundOf(page)).toBe(DARK);
  };
  await expectChosen();
  await page.reload();
  await expectChosen();

  await test.step('the theme can follow the system, also when it changes', async () => {
    await openSettings.click();
    await dialog.getByText('System', { exact: true }).click();
    await expect.poll(() => backgroundOf(page)).not.toBe(DARK);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => backgroundOf(page)).toBe(DARK);
  });
  checkPage();
});

test('journeys saved to a file can be added back, and those already there do not change', async ({ page }) => {
  const checkPage = await openApp(page);
  // Names of its own, because the other tests of this worker share its journeys.
  const lost = await readJourney(page, (await createJourney(page, 'Bus 21', 'Bus 22')).id);
  const kept = await createJourney(page, 'Bus 23');
  await page.reload();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  const addButton = settings.getByRole('button', { name: 'Add from a file' });
  const addFile = async (file: string | { name: string; mimeType: string; buffer: Buffer }) => {
    const chooser = page.waitForEvent('filechooser');
    await addButton.press('Enter');
    await (await chooser).setFiles(file);
  };

  await page.getByRole('button', { name: 'Settings' }).click();
  const download = page.waitForEvent('download');
  await settings.getByRole('button', { name: 'Save to a file' }).press('Enter');
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^voyage-eye-journeys-\d{4}-\d\d-\d\d\.json$/);
  await expect(settings.getByText(/journeys saved to a file$/)).toBeVisible();

  await page.request.delete(`${app.url}api/journeys/${lost.id}`);
  const video = { from: { name: 'Lille', stationId: 'trainline:1' } };
  await page.request.put(`${app.url}api/journeys/${kept.id}/video`, { data: video });

  await test.step('a damaged file adds nothing, and says why', async () => {
    const content = JSON.parse(await readFile(await file.path(), 'utf8')) as { journeys: SavedJourney[] };
    const last = content.journeys.at(-1)?.legs[0];
    if (last) last.serviceDate = '2026-02-30';
    await addFile({ name: 'damaged.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(content)) });
    await expect(settings.getByText('No journeys added', { exact: true })).toBeVisible();
    await expect(
      settings.getByText(`Journey ${content.journeys.length} in this file cannot be read: its date is not a real one.`),
    ).toBeVisible();
    expect((await page.request.get(`${app.url}api/journeys/${lost.id}`)).status()).toBe(404);
  });

  await addFile(await file.path());
  await expect(settings.getByText('1 journey added', { exact: true })).toBeVisible();
  await expect(settings.getByText(/already there and ha(s|ve) not changed\.$/)).toBeVisible();
  await expect(addButton).toBeFocused();
  expect(await readJourney(page, lost.id)).toEqual(lost);
  expect((await readJourney(page, kept.id)).video).toEqual(video);
  await page.keyboard.press('Escape');
  await expect(tileOf(page, lost.id)).toBeVisible();
  checkPage([/400/]);
});

test('an export keeps its format when the settings change meanwhile', async ({ page }) => {
  await allowSoftwareEncoding(page);
  const checkPage = await openApp(page);
  const journey = await createJourney(page, 'Bus 1');
  await page.goto(`${app.url}#journey/${journey.id}/video`);
  await expect(page.getByText('Preview ready.')).toBeAttached();
  await page.getByRole('button', { name: 'Export video' }).click();
  await expect(page.getByRole('progressbar', { name: 'Exporting the video' })).toBeVisible();
  // As another tab does it: the page is too busy drawing to be clicked quickly.
  await page.evaluate(() => {
    const settings = { theme: 'system', format: { date: 'month-first', distance: 'mi' } };
    localStorage.setItem('voyage-eye-settings', JSON.stringify(settings));
    window.dispatchEvent(new StorageEvent('storage', { key: 'voyage-eye-settings' }));
  });
  await expect(shownDistance(page, 'December 17, 2026, about 18 mi')).toBeVisible({ timeout: 60_000 });
  await expectCredits(page, /17 December 2026.*\n.*about 29 km/);
  // Without a file, nothing has to match.
  await page.getByRole('button', { name: 'Cancel' }).press('Enter', { timeout: 60_000 });
  await expectCredits(page, /December 17, 2026.*\n.*about 18 mi/);
  checkPage();
});

test('"What is covered" keeps what was typed, and says how to get timetables', async ({ page }) => {
  const checkPage = await openApp(page);
  const heading = page.getByRole('heading', { name: 'What is covered' });
  const linkIn = (form: Locator) => form.getByRole('link', { name: 'What is covered' });

  await test.step('from the search of a new journey, and Back', async () => {
    const add = page.getByRole('button', { name: 'Add a journey' });
    const panel = page.getByRole('dialog', { name: 'Add a journey' });
    await expect(add).toBeVisible();
    await expect(page.locator('body')).toBeFocused();
    await add.click();
    const form = panel.getByRole('form', { name: 'Find a train' });
    await form.getByLabel('Date of departure').fill('2026-12-17');
    await linkIn(form).click();
    await expect(heading).toBeFocused();
    await expect(panel).toBeHidden();
    await expect(page.getByRole('row', { name: /^Spain Renfe.*Iryo.* Yes$/ })).toBeVisible();
    await expect(page.getByRole('row', { name: 'SNCF No copy yet' })).toBeVisible();
    await expect(page.getByText('node scripts/snapshot.mjs')).toBeVisible();
    for (const goBack of [() => page.goBack(), () => page.getByRole('button', { name: 'Back to journeys' }).click()]) {
      await goBack();
      await expect(panel).toBeVisible();
      await expect(linkIn(form)).toBeFocused();
      await expect(form.getByLabel('Date of departure')).toHaveValue('2026-12-17');
      await linkIn(form).click();
      await expect(heading).toBeFocused();
    }
    await page.goBack();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(add).toBeFocused();
  });

  await test.step('from the form of a leg', async () => {
    const journey = await createJourney(page, 'Bus 1');
    await page.goto(`${app.url}#journey/${journey.id}`);
    await page.getByRole('button', { name: 'Add a leg' }).click();
    const form = page.getByRole('form', { name: 'Find a train' });
    await form.getByLabel('Date of departure').fill('2026-12-16');
    await linkIn(form).click();
    await expect(heading).toBeFocused();
    await page.getByRole('button', { name: 'Back to the journey' }).click();
    await expect(linkIn(form)).toBeFocused();
    await expect(form.getByLabel('Date of departure')).toHaveValue('2026-12-16');
  });
  checkPage();
});

test('the map shows the route from close when it was found behind "What is covered"', async ({ page }) => {
  const checkPage = await openApp(page);
  const data = { ...busFrom('trainline:1', 'trainline:2'), mode: 'rail', serviceName: 'TER 1' };
  const created = await page.request.post(`${app.url}api/journeys`, { data });
  const journey = (await created.json()) as SavedJourney;
  const answer = Promise.withResolvers<void>();
  await page.route('**/path', async (route) => {
    await answer.promise;
    await route.continue();
  });
  await page.goto(`${app.url}#journey/${journey.id}`);
  // Only said where the map is close enough to place a via point.
  const isClose = page.getByText('click the railway the train took');
  await expect(isClose).toBeVisible();
  await page.getByRole('link', { name: 'What is covered' }).first().click();
  const found = page.waitForResponse('**/path');
  answer.resolve();
  await found;
  // Drawn behind the page.
  await expect(page.getByText('29 km by rail').first()).toBeAttached();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Make the video' })).toBeVisible();
  await expect(isClose).toBeVisible();
  checkPage();
});

test('the tabs of a journey follow the keyboard and the address, and keep what they show', async ({ page }) => {
  const checkPage = await openApp(page);
  const journey = await createJourney(page, 'Bus 1');
  const address = `${app.url}#journey/${journey.id}`;
  await page.goto(address);
  const route = page.getByRole('tab', { name: 'Route' });
  const video = page.getByRole('tab', { name: 'Video' });
  const map = page.getByRole('region', { name: 'Map of the route' });
  const picture = page.getByRole('img', { name: /^The video/ });
  // A via point is always at the same place of the map, so it tells whether the map has moved.
  const marker = page.locator('.via-marker');

  await expect(page.getByRole('heading', { level: 2, name: 'Lille Flandres to Lens' })).toBeFocused();
  await expect(shownDistance(page, 'About 29 km')).toBeVisible();
  await map.click({ position: { x: 100, y: 100 } });
  await expect(shownDistance(page, /^About (?!29 )\d+ km$/)).toBeVisible();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.waitForTimeout(1000);
  const place = await marker.boundingBox();

  await test.step('with the arrow keys', async () => {
    // Its preview is not made before anyone asks for it.
    await expect(page.locator('canvas[role="img"]')).toHaveCount(0);
    await route.focus();
    await page.keyboard.press('ArrowRight');
    await expect(video).toBeFocused();
    await expect(page).toHaveURL(`${address}/video`);
    await expect(page.getByRole('tabpanel', { name: 'Video' })).toContainText('Names in the title');
    await expect(map).toBeHidden();
    await expect(page.getByText('Preview ready.')).toBeAttached();
    await page.keyboard.press('ArrowLeft');
    await expect(route).toBeFocused();
    await expect(page).toHaveURL(address);
    await expect(picture).toBeHidden();
    await expect.poll(() => marker.boundingBox()).toEqual(place);
  });

  await test.step('with the button, Back and Forward, and after a reload', async () => {
    await page.getByRole('button', { name: 'Make the video' }).click();
    // The button is gone.
    await expect(video).toBeFocused();
    await expect(picture).toBeVisible();
    await page.getByRole('textbox', { name: 'From' }).focus();
    await page.goBack();
    await expect(route).toBeFocused();
    await expect(map).toBeVisible();
    await page.goForward();
    await expect(video).toHaveAttribute('aria-selected', 'true');
    await page.reload();
    await expect(page.getByText('Preview ready.')).toBeAttached();
    // Now it is the map that waits.
    await expect(page.locator('.route-map')).toHaveCount(0);
    await route.click();
    await expect(map).toBeVisible();
    await video.click();
    await expect(video).toHaveAttribute('aria-selected', 'true');
    await page.goBack();
    await expect(route).toBeFocused();
  });

  await test.step('and Back closes a question that was open', async () => {
    await page.request.post(`${app.url}api/journeys/${journey.id}/legs`, {
      data: { ...busFrom('trainline:2', 'trainline:1'), serviceName: 'Bus 2' },
    });
    await page.reload();
    const question = page.getByRole('dialog', { name: 'Remove this leg?' });
    // For each: what is opened first, and shown again by Back.
    for (const [first, shown] of [
      [video, page.getByRole('tabpanel', { name: 'Video' })],
      [
        page.getByRole('link', { name: 'What is covered' }).first(),
        page.getByRole('heading', { name: 'What is covered' }),
      ],
    ] as const) {
      await first.click();
      await expect(shown).toBeVisible();
      await page.evaluate((hash) => {
        location.hash = hash;
      }, `#journey/${journey.id}`);
      await page.getByRole('button', { name: 'Remove leg 2 (Bus 2)' }).click();
      await expect(question).toBeVisible();
      await page.goBack();
      await expect(shown).toBeVisible();
      await expect(page.locator('body')).not.toHaveClass(/modal-open/);
      await page.goForward();
      await expect(map).toBeVisible();
      await expect(question).toBeHidden();
    }
  });
  checkPage();
});

test('the video follows a leg that changes after its tab was open', async ({ page }) => {
  const checkPage = await openApp(page);
  const journey = await createJourney(page, 'Bus 1', 'Bus 2');
  await page.goto(`${app.url}#journey/${journey.id}/video`);
  const route = page.getByRole('tab', { name: 'Route' });
  const video = page.getByRole('tab', { name: 'Video' });
  const from = page.getByRole('textbox', { name: 'From' });
  const to = page.getByRole('textbox', { name: 'To', exact: true });
  await from.fill('Lille');
  await to.fill('Lens centre');
  await expect.poll(async () => (await readJourney(page, journey.id)).video?.to?.name).toBe('Lens centre');

  await test.step('another station has its own name, and the other end keeps the one chosen', async () => {
    await route.click();
    await page.getByRole('button', { name: 'Change leg 2 (Bus 2)' }).click();
    const form = page.getByRole('form', { name: 'Enter by hand' });
    const arrival = form.getByRole('combobox', { name: 'Arrival stop' });
    await arrival.fill('');
    await enterStation(form, 'Arrival stop', 'Arras, France');
    await form.getByRole('button', { name: 'Save leg' }).click();
    await expect(page.getByRole('heading', { name: '2. Bus 2' })).toBeFocused();
    await video.click();
    await expect(to).toHaveValue('Arras');
    await expect(from).toHaveValue('Lille');
    await expect(page.getByRole('img', { name: 'The video, from Lille to Arras' })).toBeVisible();
    await expectCredits(page, /2\. Lille Flandres to Arras/);
    // The next choice must not save the old name again.
    await page.getByText('Night', { exact: true }).click();
    await expect.poll(async () => (await readJourney(page, journey.id)).video?.look).toBe('night');
    const saved = (await readJourney(page, journey.id)).video;
    expect([saved?.from?.name, saved?.to]).toEqual(['Lille', undefined]);
  });

  await test.step('a leg without a route is named on both tabs, and there is no video of the old line', async () => {
    await page.route('**/path', (path) => path.fulfill({ status: 500, body: '' }));
    await route.click();
    await page.getByRole('region', { name: 'Map of the route' }).click({ position: { x: 100, y: 100 } });
    const missing = page.getByText('A video needs the route of every leg. Not available: leg 2 (Bus 2).');
    await expect(missing).toBeVisible();
    await video.click();
    await expect(page.getByText('Route not found for leg 2 (Bus 2)')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export video' })).toHaveCount(0);
    await page.unroute('**/path');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('img', { name: 'The video, from Lille to Arras' })).toBeVisible();
    await expect(from).toHaveValue('Lille');
  });
  // The answer 500 was asked for.
  checkPage([/status of 500/]);
});

test('an export goes on in the other tab, and leaving the journey asks first', async ({ page }) => {
  // The export first waits for the browser, so that the page is not too busy drawing to be used.
  await allowSoftwareEncoding(page, { isSlow: true });
  const checkPage = await openApp(page);
  const journey = await createJourney(page, 'Bus 1');
  const address = `${app.url}#journey/${journey.id}`;
  await page.reload();
  await tileOf(page, journey.id).click();
  await expect(page.getByRole('button', { name: 'Make the video' })).toBeEnabled();
  await page.getByRole('button', { name: 'Make the video' }).click();
  await expect(page.getByText('Preview ready.')).toBeAttached();
  await page.getByRole('button', { name: 'Export video' }).click();
  const progress = page.getByRole('progressbar', { name: 'Exporting the video' });
  await expect(progress).toBeVisible();

  await test.step('its progress is on the tab of the route, where nothing can be changed', async () => {
    await page.getByRole('tab', { name: 'Route' }).click();
    await expect(page).toHaveURL(address);
    await expect(progress).toBeVisible();
    await expect(page.getByText(/^The journey cannot be changed until the file is saved/)).toBeVisible();
    for (const name of ['Change Bus 1', 'Add a leg', 'Add at the map centre', 'Map look']) {
      await expect(page.getByRole('button', { name })).toBeDisabled();
    }
  });

  const dialog = page.getByRole('dialog', { name: 'Stop the export?' });
  await test.step('"Back to journeys" and the logo ask, and "Stay" changes nothing', async () => {
    const back = page.getByRole('button', { name: 'Back to journeys' });
    await back.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Stay' }).click();
    await expect(dialog).toBeHidden();
    await expect(back).toBeFocused();
    await expect(page).toHaveURL(address);
    await expect(progress).toBeVisible();
    await page.getByRole('link', { name: 'Voyage Eye' }).click();
    await expect(dialog).toBeVisible();
    // Back in the browser means "Stay" here.
    await page.evaluate(() => history.back());
    await expect(dialog).toBeHidden();
    await expect(progress).toBeVisible();
  });

  await test.step('the question is in front of the settings, which close', async () => {
    const settings = page.getByRole('dialog', { name: 'Settings' });
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(settings).toBeVisible();
    await page.evaluate(() => {
      location.hash = '#journeys';
    });
    await expect(dialog).toBeVisible();
    await expect(settings).toBeHidden();
    await expect.poll(() => dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused();
    await expect(progress).toBeVisible();
  });

  await test.step('"What is covered" does not leave the journey', async () => {
    await page.getByRole('link', { name: 'What is covered' }).first().click();
    await expect(page.getByRole('heading', { name: 'What is covered' })).toBeVisible();
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: 'Back to the journey' }).click();
    await expect(progress).toBeVisible();
  });

  await test.step('the browser asks before it loads the page again', async () => {
    const asked = page.waitForEvent('dialog');
    const reload = page.evaluate(() => location.reload());
    const question = await asked;
    expect(question.type()).toBe('beforeunload');
    await question.dismiss();
    await reload;
    await expect(progress).toBeVisible();
  });

  await test.step('the video is made there too, and "Stop and leave" stops it', async () => {
    const isMade = untilAboveZero(progress);
    await answerEncoder(page);
    await isMade;
    // The page is slow to answer while it draws: see startAndCancelExport.
    const slowly = { timeout: 60_000 };
    await page.getByRole('button', { name: 'Back to journeys' }).press('Enter', slowly);
    await dialog.getByRole('button', { name: 'Stop and leave' }).press('Enter', slowly);
    const tile = tileOf(page, journey.id);
    await expect(tile).toBeFocused(slowly);
    // Nothing asks any more, and the journey can be changed again.
    await tile.click();
    await expect(page.getByRole('button', { name: 'Add a leg' })).toBeEnabled();
    await page.getByRole('button', { name: 'Back to journeys' }).click();
    await expect(tile).toBeFocused();
  });
  checkPage();
});

test('when the export ends before the answer, the page stays and says how', async ({ page }) => {
  await allowSoftwareEncoding(page, { largestWidth: 2560, isSlow: true });
  const checkPage = await openApp(page);
  const journey = await createJourney(page, 'Bus 1');
  const address = `${app.url}#journey/${journey.id}/video`;
  await page.goto(address);
  await page.getByRole('button', { name: 'Export video' }).click();
  await page.goBack();
  const dialog = page.getByRole('dialog', { name: 'Stop the export?' });
  await expect(dialog).toBeVisible();
  await answerEncoder(page);
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(address);
  await expect(page.getByText('This browser cannot export the video as chosen')).toBeVisible();
  await expect(page.locator('body')).not.toBeFocused();
  checkPage();
});

test('works in a browser that keeps nothing, and says so', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  const checkPage = await openApp(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await dialog.getByText('Miles').click();
  await expect(dialog.getByRole('radio', { name: 'Miles' })).toBeChecked();
  await expect(dialog.getByText('This browser does not let the page save your settings.')).toBeVisible();
  checkPage();
});

/** The dark background of docs/brand.md. */
const DARK = 'rgb(23, 21, 26)';

const backgroundOf = (page: Page): Promise<string> =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test('the page of a journey fits the window, and only its column scrolls', async ({ page }) => {
  const checkPage = await openApp(page);
  // The longest that has to fit: four stops, and a title on two lines.
  const data = { ...busFrom('trainline:1', 'trainline:2', 'trainline:4', 'trainline:1'), serviceName: 'Bus 1' };
  const one = (await (await page.request.post(`${app.url}api/journeys`, { data })).json()) as SavedJourney;
  const several = await createJourney(page, 'Bus 1', 'Bus 2', 'Bus 3');
  const map = page.getByRole('region', { name: 'Map of the route' });
  const picture = page.getByRole('img', { name: /^The video/ });
  const top = page.getByRole('link', { name: 'Voyage Eye' });
  /** Turns the wheel over the column, as far as it goes. Nothing else may move. */
  async function scrollColumn(last: Locator) {
    await page.getByRole('heading', { level: 2 }).filter({ visible: true }).hover();
    await page.mouse.wheel(0, 5000);
    await expect(last).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => [window.scrollY, document.documentElement.scrollTop])).toEqual([0, 0]);
    await expect(top).toBeInViewport({ ratio: 1 });
  }
  const expectNoScrolling = async () =>
    expect(
      await page.evaluate(() => {
        const { scrollHeight, clientHeight, scrollWidth, clientWidth } = document.documentElement;
        return [scrollHeight - clientHeight, scrollWidth - clientWidth];
      }),
    ).toEqual([0, 0]);

  for (const [width, height] of [
    [1512, 780],
    [1280, 720],
    [375, 812],
  ] as const) {
    await page.setViewportSize({ width, height });
    const isBeside = width > 960;
    for (const journey of [one, several]) {
      await test.step(`${journey === one ? 'one leg' : 'three legs'} at ${width} x ${height}`, async () => {
        await page.goto(`${app.url}#journey/${journey.id}`);
        const makeVideo = page.getByRole('button', { name: 'Make the video' });
        await expect(makeVideo).toBeEnabled();
        await expectNoScrolling();
        await expect(map).toBeInViewport({ ratio: 1 });
        await expect(makeVideo).toBeInViewport({ ratio: 1 });
        const addLeg = page.getByRole('button', { name: 'Add a leg' });
        if (journey === one) {
          const title = await page.getByRole('heading', { level: 2 }).filter({ visible: true }).boundingBox();
          expect(title?.height, 'two lines').toBeGreaterThan(50);
          await expect(page.getByRole('heading', { name: 'Not the right line?' })).toBeAttached();
        }
        if (isBeside && journey === one) {
          await expect(addLeg).toBeInViewport({ ratio: 1 });
          const hidden = await page
            .locator('.journey-page__side')
            .evaluate(({ scrollHeight, clientHeight }) => scrollHeight - clientHeight);
          expect(hidden, 'nothing to scroll').toBe(0);
        }
        await scrollColumn(addLeg);
        await expect(map).toBeInViewport({ ratio: 1 });
        await expect(makeVideo).toBeInViewport({ ratio: 1 });

        await makeVideo.click();
        await expect(page.getByText('Preview ready.')).toBeAttached();
        await expectNoScrolling();
        const exportVideo = page.getByRole('button', { name: 'Export video' });
        const lastChoice = page.getByText('“Made with Voyage Eye”', { exact: true });
        if (isBeside) {
          await expect(exportVideo).toBeInViewport({ ratio: 1 });
          await expect(lastChoice).toBeInViewport({ ratio: 1 });
        }
        await expect(picture).toBeInViewport({ ratio: 1 });
        await scrollColumn(isBeside ? lastChoice : exportVideo);
        await expect(picture).toBeInViewport({ ratio: 1 });
      });
    }
  }
  // The test browser cannot encode in hardware, and says so.
  checkPage();
});

test('the list of journeys comes back where it was left', async ({ page }) => {
  const checkPage = await openApp(page);
  for (const name of ['Bus 21', 'Bus 22', 'Bus 23', 'Bus 24']) await createJourney(page, name);
  await page.setViewportSize({ width: 800, height: 500 });
  await page.reload();
  const last = page.getByRole('link', { name: /Bus \d/ }).last();
  // It scrolls to the link, which a click of the test could do too, after the position was read.
  await last.focus();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  const position = await page.evaluate(() => window.scrollY);
  await last.press('Enter');
  await page.getByRole('button', { name: 'Back to journeys' }).click();
  await expect(last).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(position);
  await page.getByRole('link', { name: 'What is covered' }).first().click();
  await expect(page.getByRole('heading', { name: 'What is covered' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('link', { name: 'Trainline, ODbL' })).toBeAttached();
  await page.goBack();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(position);
  checkPage();
});

test('the look chosen on the map is the one of the video, and leaves the route as it was', async ({ page }) => {
  const checkPage = await openApp(page);
  const journey = await createJourney(page, 'Bus 8');
  await page.goto(`${app.url}#journey/${journey.id}`);
  const map = page.getByRole('region', { name: 'Map of the route' });
  const mapLook = page.getByRole('button', { name: 'Map look' });
  const viaPoint = page.locator('.via-marker');
  const night = page.getByRole('radio', { name: 'Night', exact: true });
  const savedLook = async () => (await readJourney(page, journey.id)).video?.look;
  const land = async () => (await routeOnMap(map)).land;

  await test.step('with a via point, which stays in place like the line and the view', async () => {
    const makeVideo = page.getByRole('button', { name: 'Make the video' });
    await expect(makeVideo).toBeEnabled();
    // The map only shows the whole route again as long as the user has not moved it.
    await page.getByRole('button', { name: 'Zoom out' }).click();
    await map.click({ position: { x: 300, y: 300 } });
    await expect(viaPoint).toHaveCount(1);
    await expect(makeVideo).toBeEnabled();
    await expect.poll(land).toBe(LAND.atlas);
    const place = await viaPoint.boundingBox();
    const before = await routeOnMap(map);
    expect(before.right - before.left).toBeGreaterThan(100);

    await mapLook.click();
    await expect(page.getByRole('radio', { name: 'Atlas' })).toBeFocused();
    await page.getByText('Night', { exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(mapLook).toBeFocused();
    await expect.poll(land).toBe(LAND.night);
    const after = await routeOnMap(map);
    for (const side of ['left', 'right', 'top', 'bottom'] as const) {
      expect(Math.abs(after[side] - before[side]), side).toBeLessThan(3);
    }
    expect(await viaPoint.boundingBox()).toEqual(place);
  });

  await test.step('a click on the map only closes the choice', async () => {
    await mapLook.click();
    // By force, because something else over the map receives it.
    await map.click({ position: { x: 400, y: 350 }, force: true });
    await expect(night).toBeHidden();
    await expect(mapLook).toBeFocused();
    await expect(viaPoint).toHaveCount(1);
  });

  await test.step('it is the look of the tab Video, also after a reload', async () => {
    await expect.poll(savedLook).toBe('night');
    await page.getByRole('tab', { name: 'Video' }).click();
    await expect(night).toBeChecked();
    await page.reload();
    await expect(night).toBeChecked();
    await page.getByRole('tab', { name: 'Route' }).click();
    await expect(viaPoint).toHaveCount(1);
    await expect.poll(land).toBe(LAND.night);
  });

  await test.step('and the other way round, on the map that is already there', async () => {
    await page.getByRole('tab', { name: 'Video' }).click();
    await page.getByText('Paper', { exact: true }).click();
    await page.getByRole('tab', { name: 'Route' }).click();
    await expect.poll(land).toBe(LAND.paper);
    await expect(viaPoint).toHaveCount(1);
  });

  await test.step('the tab Route says when it was not saved', async () => {
    await page.route('**/video', (route) => route.fulfill({ status: 500, body: '' }));
    await mapLook.click();
    await page.getByRole('tabpanel', { name: 'Route' }).getByText('Blueprint', { exact: true }).click();
    const notSaved = page.getByText('Choices not saved', { exact: true }).filter({ visible: true });
    await expect(notSaved).toBeVisible();
    await page.unroute('**/video');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect.poll(savedLook).toBe('blueprint');
    await expect(notSaved).toBeHidden();
    await expect(page.getByRole('tab', { name: 'Route' })).toBeFocused();
  });

  await test.step('the tile of the journey has it too, after going back', async () => {
    await page.getByRole('button', { name: 'Back to journeys' }).click();
    const tile = page.getByRole('listitem').filter({ has: tileOf(page, journey.id) });
    await expect(tile.locator('svg rect').first()).toHaveAttribute('fill', LOOKS.blueprint.land);
  });
  checkPage([/500/]);
});

test('names, look and sorting come back, also when the page is left at once', async ({ page }) => {
  const blocked = await replaceInternet(page);
  const journey = await createJourney(page, 'Bus 5');
  // Added later, but dated before.
  const older = { ...busFrom('trainline:2', 'trainline:1'), serviceName: 'Bus 4', serviceDate: '2026-12-01' };
  await page.request.post(`${app.url}api/journeys`, { data: older });
  await page.goto(`${app.url}#journey/${journey.id}/video`);
  const from = page.getByRole('textbox', { name: 'From' });
  const night = page.getByRole('radio', { name: 'Night', exact: true });
  const names = page.getByRole('link', { name: /Bus [45]/ }).getByRole('heading');

  await test.step('after loading the page again, right after a change', async () => {
    await expect(from).toHaveValue('Lille Flandres');
    await from.fill('Lille');
    await page.reload();
    await expect(from).toHaveValue('Lille');
    await expect(night).not.toBeChecked();
  });

  await test.step('after going back to the route', async () => {
    await page.getByText('Night', { exact: true }).click();
    await page.getByRole('tab', { name: 'Route' }).click();
    await page.getByRole('button', { name: 'Make the video' }).click();
    await expect(night).toBeChecked();
    await expect(from).toHaveValue('Lille');
  });

  await test.step('also when the last save is slow', async () => {
    await page.route('**/video', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await from.fill('Lille centre');
    await page.getByRole('tab', { name: 'Route' }).click();
    await page.getByRole('button', { name: 'Make the video' }).click();
    await expect(from).toHaveValue('Lille centre');
    // Or the next step would refuse this save too, and the one after it would make "Try again" disappear.
    await expect.poll(async () => (await readJourney(page, journey.id)).video?.from?.name).toBe('Lille centre');
    await page.unroute('**/video');
  });

  await test.step('and nothing is lost when the server does not answer', async () => {
    await page.route('**/video', (route) => route.fulfill({ status: 500, body: '' }));
    await page.getByRole('textbox', { name: 'To', exact: true }).fill('Lens-Liévin');
    await expect(page.getByText('Choices not saved', { exact: true })).toBeVisible();
    await page.unroute('**/video');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect.poll(async () => (await readJourney(page, journey.id)).video?.to?.name).toBe('Lens-Liévin');
    await expect(page.getByText('Choices not saved', { exact: true })).toBeHidden();
    await expect(page.getByRole('tab', { name: 'Video' })).toBeFocused();
    await expect(page.getByText('Choices saved.')).toBeAttached();
  });

  const sort = page.getByRole('combobox', { name: 'Sort by' });
  await test.step('the list stays sorted as chosen', async () => {
    await page.goto(app.url);
    await expect(names).toHaveText(['Lille Flandres to Lens', 'Lens to Lille Flandres']);
    await sort.selectOption('Recently added');
    await expect(names).toHaveText(['Lens to Lille Flandres', 'Lille Flandres to Lens']);
    await page.reload();
    await expect(sort).toHaveValue('added');
    await expect(names).toHaveText(['Lens to Lille Flandres', 'Lille Flandres to Lens']);
  });

  await test.step('and stays when it cannot be sorted again', async () => {
    await page.route('**/api/journeys?*', (route) => route.fulfill({ status: 500, body: '' }));
    await sort.focus();
    await sort.selectOption('Date of travel');
    await expect(page.getByText('List not up to date', { exact: true })).toBeVisible();
    await expect(sort).toBeFocused();
    await expect(sort).toHaveValue('date');
    await expect(names).toHaveText(['Lens to Lille Flandres', 'Lille Flandres to Lens']);
    await page.unroute('**/api/journeys?*');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(names).toHaveText(['Lille Flandres to Lens', 'Lens to Lille Flandres']);
    await expect(page.getByRole('heading', { name: 'Your journeys' })).toBeFocused();
  });
  expect(blocked, 'requests to the internet').toEqual([]);
});

/** By bus from Lille to Lens, once for each name. */
async function createJourney(page: Page, ...names: string[]): Promise<SavedJourney> {
  const [first, ...others] = names.map((serviceName) => ({ ...busFrom('trainline:1', 'trainline:2'), serviceName }));
  const created = await page.request.post(`${app.url}api/journeys`, { data: first });
  const journey = (await created.json()) as SavedJourney;
  for (const data of others) await page.request.post(`${app.url}api/journeys/${journey.id}/legs`, { data });
  return journey;
}

const busFrom = (...stationIds: string[]) => ({ mode: 'bus', serviceDate: '2026-12-17', stationIds });

async function readJourney(page: Page, id: string): Promise<SavedJourney> {
  return (await (await page.request.get(`${app.url}api/journeys/${id}`)).json()) as SavedJourney;
}

/**
 * Opens the app without the internet. Call the function it returns at the end: it checks that nothing went wrong, besides what
 * the test expects.
 */
async function openApp(page: Page) {
  const problems = watchProblems(page);
  const blocked = await replaceInternet(page);
  await page.goto(app.url);
  return (expected: RegExp[] = []) => {
    expect(blocked, 'requests to the internet').toEqual([]);
    const others = problems.filter((problem) => !expected.some((text) => text.test(problem)));
    expect(others, 'errors in the page').toEqual([]);
  };
}

/** Of the route on the page. The list of journeys, hidden behind it, has distances too. */
const shownDistance = (page: Page, text: string | RegExp): Locator =>
  page.getByText(text, { exact: true }).filter({ visible: true });

/** The leg whose route can be corrected. Only its card has the stops and the via points. It has none yet. */
async function expectSelected(page: Page, name: string) {
  await expect(page.getByRole('button', { name: `Show on the map ${name}` })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: `Not the right line? For ${name}` })).toBeVisible();
}

/** Opens the credits of the video, and closes them again. */
async function expectCredits(page: Page, text: RegExp) {
  // With the keyboard, because the page is slow to answer while it draws: see startAndCancelExport.
  const slowly = { timeout: 60_000 };
  const open = page.getByRole('button', { name: 'See credits' });
  await open.press('Enter', slowly);
  const credits = page.getByLabel('Credits to paste in the video description');
  await expect(credits).toBeFocused(slowly);
  await expect(credits).toHaveValue(text);
  await credits.press('Escape', slowly);
  await expect(open).toBeFocused(slowly);
}

/** The link that is the whole tile of a journey. */
const tileOf = (page: Page, id: string): Locator => page.getByRole('link').and(page.locator(`[id="journey-${id}"]`));

async function openNewForm(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Add a journey' }).click();
  return openForm(page);
}

async function openForm(page: Page): Promise<Locator> {
  await page.getByRole('tab', { name: 'Enter by hand' }).click();
  return page.getByRole('form', { name: 'Enter by hand' });
}

/** Chooses a station in the open list. */
async function choose(field: Locator, name: string) {
  await field.page().getByRole('option', { name, exact: true }).click();
  await expect(field).toHaveValue(name);
}

/** For a station whose name nothing else starts with. */
async function enterStation(form: Locator, label: string, name: string) {
  const field = form.getByRole('combobox', { name: label });
  await field.pressSequentially(name.slice(0, 4));
  await choose(field, name);
}

/** The colour of the land on the map of the route, and the pixels between which the route and its via points are. */
async function routeOnMap(map: Locator) {
  const picture = (await map.screenshot()).toString('base64');
  return map.evaluate(async (element, data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const { width, height } = bitmap;
    const context = new OffscreenCanvas(width, height).getContext('2d');
    if (!context) throw new Error('No canvas');
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, width, height).data;
    const route = getComputedStyle(element).getPropertyValue('--map-route');
    const counts = new Map<string, number>();
    const found = { left: width, right: 0, top: height, bottom: 0 };
    for (let index = 0; index < width * height; index++) {
      const rgb = pixels.subarray(index * 4, index * 4 + 3);
      const colour = `#${[...rgb].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
      counts.set(colour, (counts.get(colour) ?? 0) + 1);
      if (colour !== route) continue;
      const [x, y] = [index % width, Math.floor(index / width)];
      found.left = Math.min(found.left, x);
      found.right = Math.max(found.right, x);
      found.top = Math.min(found.top, y);
      found.bottom = Math.max(found.bottom, y);
    }
    const [land] = [...counts].reduce((most, next) => (next[1] > most[1] ? next : most));
    return { land, ...found };
  }, picture);
}

async function startAndCancelExport(page: Page) {
  await page.getByRole('button', { name: 'Export video' }).click();
  const progress = page.getByRole('progressbar', { name: 'Exporting the video' });
  // 1% is 5 frames of 480 for one leg, drawn and given to the encoder.
  await untilAboveZero(progress);
  // The page only answers between two frames. Without a graphics card, one can take 5 seconds.
  await page.getByRole('button', { name: 'Cancel' }).press('Enter', { timeout: 60_000 });
  await expect(page.getByText('Export cancelled.')).toBeAttached();
  await expect(page.getByRole('button', { name: 'Export video' })).toBeEnabled();
}

function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  return problems;
}

/**
 * Makes the encoder the same on every machine: Chromium's own, never that of a graphics card. With `largestWidth` it also plays a browser that cannot encode
 * larger videos, and with `isSlow` one that only answers at the event "encoder-answers".
 */
async function allowSoftwareEncoding(page: Page, { largestWidth = 3840, isSlow = false } = {}) {
  await page.addInitScript(
    ({ largestWidth, isSlow }) => {
      const { isConfigSupported } = VideoEncoder;
      const { configure } = VideoEncoder.prototype;
      const inSoftware = (config: VideoEncoderConfig) => ({
        ...config,
        hardwareAcceleration: 'prefer-software' as const,
      });
      const canAnswer = isSlow && new Promise((resolve) => window.addEventListener('encoder-answers', resolve));
      VideoEncoder.isConfigSupported = async (config) => {
        await canAnswer;
        return config.width > largestWidth
          ? { supported: false, config }
          : isConfigSupported.call(VideoEncoder, inSoftware(config));
      };
      VideoEncoder.prototype.configure = function (config) {
        configure.call(this, inSoftware(config));
      };
    },
    { largestWidth, isSlow },
  );
}

/** For `isSlow`. */
const answerEncoder = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('encoder-answers')));

/** Waits inside the page: drawing in 4K without a graphics card keeps it too busy to be asked again and again. */
async function untilAboveZero(progress: Locator) {
  await progress.evaluate(
    (bar) =>
      new Promise<void>((resolve, reject) => {
        const observer = new MutationObserver(() => {
          if (!bar.isConnected) reject(new Error('The export stopped before the first percent'));
          else if (Number(bar.getAttribute('aria-valuenow')) > 0) resolve();
          else return;
          observer.disconnect();
        });
        observer.observe(document, { subtree: true, childList: true, attributes: true });
      }),
  );
}

/** Counted on a small copy: enough to tell a drawing from an empty picture. */
function countColours(canvas: Locator): Promise<number> {
  return canvas.evaluate((source: HTMLCanvasElement) => {
    const copy = new OffscreenCanvas(192, 108);
    const context = copy.getContext('2d');
    if (!context) return 0;
    context.drawImage(source, 0, 0, copy.width, copy.height);
    const { data } = context.getImageData(0, 0, copy.width, copy.height);
    return new Set(new Uint32Array(data.buffer)).size;
  });
}
