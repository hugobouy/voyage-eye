import type { VideoLeg, VideoProject } from '../../src/scene/project.ts';

export type JourneyId = 'france' | 'italy' | 'spain' | 'britain' | 'sardinia';
export type Journeys = Record<JourneyId, VideoLeg[]>;

/** The panel of the app where a train is found, in its three states. */
export type AppPicture = 'form' | 'trains' | 'save';
/** Pixels of the page. */
export const PANEL = { width: 460, height: 1500 };
/** The middle of the two buttons, in pixels of the panel. */
export type Clicks = Record<'find' | 'save', { x: number; y: number }>;

/** What a user would choose on the tab Video. "Made with Voyage Eye" is left out: the end of the teaser says it. */
const CHOICES: Record<JourneyId, Pick<VideoProject, 'from' | 'to' | 'look' | 'length'>> = {
  france: { from: 'Paris', to: 'Nice', look: 'atlas', length: 'normal' },
  spain: { from: 'Barcelona', to: 'Seville', look: 'blueprint', length: 'normal' },
  italy: { from: 'Milan', to: 'Lecce', look: 'countryside', length: 'normal' },
  britain: { from: 'London', to: 'Penzance', look: 'night', length: 'normal' },
  sardinia: { from: 'Rome', to: 'Cagliari', look: 'paper', length: 'short' },
};

export const projectOf = (id: JourneyId, journeys: Journeys): VideoProject => ({
  ...CHOICES[id],
  legs: journeys[id],
  hiddenTexts: ['made-with'],
  format: { date: 'day-first', distance: 'km' },
});
