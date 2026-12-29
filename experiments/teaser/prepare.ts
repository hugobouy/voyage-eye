// Makes what the teaser is drawn from: the journeys, with the routes found by the app, and pictures of the app itself. It asks
// a running copy of the app, which must have no journeys of its own: they would be in the pictures.
// Usage: node experiments/teaser/prepare.ts http://127.0.0.1:5391
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, type Locator, type Page } from '@playwright/test';

import type { NewLeg, NewTrainLeg, SavedJourney, Station, TrainSearchResult } from '../../src/core/api.ts';
import type { Mode } from '../../src/core/journey.ts';
import type { Path } from '../../src/core/path.ts';
import type { VideoLeg } from '../../src/scene/project.ts';
import { type AppPicture, type JourneyId, PANEL } from './journeys.ts';

const app = process.argv[2];
if (!app) throw new Error('Give the address of the app, for example http://127.0.0.1:5391');
const folder = new URL('../../exports/teaser/', import.meta.url);

interface Train {
  date: string;
  from: string;
  to: string;
  /** As in the timetable. */
  train: string;
}
interface ByHand {
  mode: Mode;
  date: string;
  name: string;
  operator?: string;
  stations: string[];
}

/** All invented: trips that anyone could have made, on trains of the timetables or on real lines. */
const PARIS_NICE = { date: '2026-12-26', from: 'Paris Gare de Lyon', to: 'Nice Ville', train: 'TGV INOUI 6165' };
const JOURNEYS: Record<JourneyId, (Train | ByHand)[]> = {
  france: [PARIS_NICE],
  italy: [{ date: '2026-06-26', from: 'Milano Centrale', to: 'Lecce', train: 'Frecciarossa 8811' }],
  spain: [{ date: '2026-05-15', from: 'Barcelona Sants', to: 'Sevilla Santa Justa', train: 'AVE 3942' }],
  britain: [
    {
      mode: 'rail',
      date: '2026-04-24',
      name: 'The Cornish Riviera',
      operator: 'Great Western Railway',
      stations: [
        'London Paddington',
        'Reading Station',
        'Taunton',
        'Exeter St Davids',
        'Plymouth',
        'Liskeard',
        'Truro',
        'Penzance',
      ],
    },
  ],
  sardinia: [
    { date: '2026-07-03', from: 'Roma Termini', to: 'Civitavecchia', train: 'Frecciabianca 8616' },
    {
      mode: 'ferry',
      date: '2026-07-03',
      name: 'Ferry to Sardinia',
      stations: ['Civitavecchia Port', 'Olbia Port'],
    },
    {
      mode: 'bus',
      date: '2026-07-04',
      name: 'Bus to Alghero',
      stations: ['Olbia', 'Alghero'],
    },
  ],
};

async function ask<Answer>(address: string, body?: unknown): Promise<Answer> {
  const response = await fetch(new URL(`/api/${address}`, app), {
    ...(body !== undefined && {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok) throw new Error(`${address}: ${await response.text()}`);
  return (response.status === 204 ? undefined : await response.json()) as Answer;
}

async function stationId(name: string, mode: Mode): Promise<string> {
  const { stations } = await ask<{ stations: Station[] }>(`stations?${new URLSearchParams({ q: name, mode })}`);
  const found = stations.find((station) => station.name === name);
  if (!found) throw new Error(`No station ${name}: ${stations.map((station) => station.name).join(', ')}`);
  return found.id;
}

async function newTrainLeg({ date, from, to, train }: Train): Promise<NewTrainLeg> {
  const query = { date, from: await stationId(from, 'rail'), to: await stationId(to, 'rail') };
  const { trains } = await ask<TrainSearchResult>(`trains?${new URLSearchParams(query)}`);
  const found = trains.find(({ leg }) => leg.serviceName === train);
  if (!found) throw new Error(`No ${train}: ${trains.map(({ leg }) => leg.serviceName).join(', ')}`);
  return { ...query, trainId: found.id };
}

async function newLeg({ mode, date, name, operator, stations }: ByHand): Promise<NewLeg> {
  const stationIds = [];
  for (const station of stations)
    stationIds.push(await stationId(station, station.endsWith(' Port') ? 'ferry' : 'rail'));
  return { mode, serviceDate: date, serviceName: name, ...(operator && { operator }), stationIds };
}

async function saveJourney(legs: (Train | ByHand)[]): Promise<VideoLeg[]> {
  let address = 'journeys';
  let journey: SavedJourney | undefined;
  for (const leg of legs) {
    journey =
      'train' in leg
        ? await ask<SavedJourney>(`${address}/from-train`, await newTrainLeg(leg))
        : await ask<SavedJourney>(address, await newLeg(leg));
    address = `journeys/${journey.id}/legs`;
  }
  if (!journey) throw new Error('A journey without legs');
  const { id, legs: saved } = journey;
  return Promise.all(saved.map(async (leg) => ({ leg, path: await ask<Path>(`journeys/${id}/legs/${leg.id}/path`) })));
}

/** The panel where a train is found: once filled in, with the trains, and about to save one of them. */
async function takePictures() {
  // The Chrome of this computer writes dates in the order its user knows. Playwright's always writes the month first.
  const browser = await chromium.launch({ channel: 'chrome' });
  // Tall enough for the whole panel, so that the teaser can scroll in it.
  const page = await browser.newPage({ viewport: { width: 1280, height: PANEL.height }, deviceScaleFactor: 4 });
  await page.goto(app as string);
  await page.getByRole('button', { name: 'Add a journey' }).first().click();
  const panel = page.getByRole('dialog', { name: 'Add a journey' });
  const form = panel.getByRole('form', { name: 'Find a train' });
  await form.getByLabel('Date of departure').fill(PARIS_NICE.date);
  await chooseStation(page, 'Departure station', PARIS_NICE.from);
  await chooseStation(page, 'Arrival station', PARIS_NICE.to);
  const picture = async (name: AppPicture) => {
    await page.waitForTimeout(500);
    const { x, width } = (await panel.boundingBox()) as { x: number; width: number };
    const clip = { x, y: 0, width, height: PANEL.height };
    await page.screenshot({ path: fileURLToPath(new URL(`app-${name}.png`, folder)), clip });
    return x;
  };
  const left = await picture('form');

  const middleOf = async (button: Locator) => {
    const box = await button.boundingBox();
    if (!box) throw new Error('A button is not on the page');
    return { x: box.x - left + box.width / 2, y: box.y + box.height / 2 };
  };
  const find = form.getByRole('button', { name: 'Find trains' });
  const clicks = { find: await middleOf(find), save: { x: 0, y: 0 } };
  await find.click();
  const save = panel.getByRole('button', { name: `Save ${PARIS_NICE.train}` });
  await save.waitFor();
  await page.mouse.move(0, 0);
  await picture('trains');
  clicks.save = await middleOf(save);
  await save.hover();
  await picture('save');
  await browser.close();
  await writeFile(new URL('clicks.json', folder), JSON.stringify(clicks));
}

async function chooseStation(page: Page, label: string, name: string) {
  const field = page.getByRole('combobox', { name: label });
  await field.pressSequentially(name.toLowerCase());
  await page.getByRole('option', { name, exact: false }).first().click();
}

const { journeys: existing } = await ask<{ journeys: SavedJourney[] }>('journeys');
if (existing.length > 0) throw new Error('This copy of the app has journeys. Use one with an empty data folder.');

await mkdir(folder, { recursive: true });
const journeys: Partial<Record<JourneyId, VideoLeg[]>> = {};
for (const [id, legs] of Object.entries(JOURNEYS) as [JourneyId, (Train | ByHand)[]][]) {
  journeys[id] = await saveJourney(legs);
  console.log(id, journeys[id].map(({ path }) => `${Math.round(path.distance / 1000)} km`).join(', '));
}
await writeFile(new URL('journeys.json', folder), JSON.stringify(journeys));
await takePictures();
