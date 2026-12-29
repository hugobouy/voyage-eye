import type { AddedJourneys } from '../core/journeys-file.ts';
import { ApiFailure, FileProblem } from './api.ts';

// What the page says after saving journeys to a file, or adding those of a file.

export interface FileResult {
  kind: 'success' | 'info' | 'error';
  title: string;
  text: string;
}

export function describeSaved(count: number, fileName: string): FileResult {
  if (count === 0) return { kind: 'info', title: 'Nothing to save', text: 'There are no journeys yet.' };
  return {
    kind: 'success',
    title: `${countJourneys(count)} saved to a file`,
    text: `Your browser saves it as ${fileName}.`,
  };
}

export function describeAdded({ added, alreadyThere }: AddedJourneys): FileResult {
  if (added + alreadyThere === 0) {
    return { kind: 'info', title: 'Nothing to add', text: 'There are no journeys in this file.' };
  }
  const others =
    alreadyThere === 1
      ? '1 journey was already there and has not changed.'
      : `${alreadyThere} journeys were already there and have not changed.`;
  if (added === 0) return { kind: 'info', title: 'Nothing to add', text: others };
  return { kind: 'success', title: `${countJourneys(added)} added`, text: alreadyThere > 0 ? others : '' };
}

export function describeFailure(step: 'save' | 'add', error: unknown): FileResult {
  const title = step === 'save' ? 'Journeys not saved to a file' : 'No journeys added';
  return { kind: 'error', title, text: reasonOf(error) };
}

/** What is wrong with a journey, for each field the server can name. */
const FIELDS: Record<string, string> = {
  id: 'an identifier is damaged or used twice',
  legs: 'it has no legs, or too many',
  mode: 'its type of transport is not known',
  serviceDate: 'its date is not a real one',
  serviceName: 'the name of a train, ferry or bus is missing or too long',
  operator: 'the name of an operator is empty or too long',
  calls: 'a leg has fewer than two stops, or too many',
  station: 'a stop has a wrong name, position or time zone',
  arrival: 'a time of arrival is not a real one',
  departure: 'a time of departure is not a real one',
  provenance: 'it does not say correctly where its data comes from',
  via: 'a via point is not correct',
  sketch: 'the small picture of its route is damaged',
  video: 'the choices for its video are not correct',
};

function reasonOf(error: unknown): string {
  if (error instanceof FileProblem) {
    return error.problem === 'too-large'
      ? 'This file is too large to be a file of journeys.'
      : 'Your browser could not read this file. Choose it again.';
  }
  if (!(error instanceof ApiFailure) || error.code === 'unreachable') {
    return 'Cannot reach the local server. Check that Voyage Eye is still running.';
  }
  if (error.code !== 'invalid-request') return 'Something went wrong in the local server. Its log has the details.';
  const { journey, field = '' } = error;
  if (journey) {
    const reason = Object.hasOwn(FIELDS, field) ? FIELDS[field] : 'a part of it is damaged';
    return `Journey ${journey} in this file cannot be read: ${reason}.`;
  }
  if (field === 'version') {
    return 'This file was saved by a newer version of Voyage Eye. Update the app on this computer, then try again.';
  }
  return 'This is not a file of journeys saved by Voyage Eye, or it is damaged.';
}

function countJourneys(count: number): string {
  return count === 1 ? '1 journey' : `${count} journeys`;
}
