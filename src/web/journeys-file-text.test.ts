import { expect, test } from 'vitest';
import { ApiFailure } from './api.ts';
import { describeAdded, describeFailure, describeSaved } from './journeys-file-text.ts';

test('says how many journeys were added, and how many were already there', () => {
  expect(describeAdded({ added: 3, alreadyThere: 0 })).toEqual({
    kind: 'success',
    title: '3 journeys added',
    text: '',
  });
  expect(describeAdded({ added: 1, alreadyThere: 2 })).toMatchObject({
    title: '1 journey added',
    text: '2 journeys were already there and have not changed.',
  });
  expect(describeAdded({ added: 0, alreadyThere: 1 })).toEqual({
    kind: 'info',
    title: 'Nothing to add',
    text: '1 journey was already there and has not changed.',
  });
  expect(describeAdded({ added: 0, alreadyThere: 0 }).text).toBe('There are no journeys in this file.');
  expect(describeSaved(0, 'file.json').kind).toBe('info');
});

test('says in plain words what is wrong with a file', () => {
  const textOf = (details: { field?: string; journey?: number }) =>
    describeFailure('add', new ApiFailure('invalid-request', 'for developers', details)).text;
  expect(textOf({ journey: 3, field: 'serviceDate' })).toBe(
    'Journey 3 in this file cannot be read: its date is not a real one.',
  );
  expect(textOf({ journey: 1, field: 'toString' })).toContain('a part of it is damaged');
  expect(textOf({ field: 'version' })).toContain('newer version');
  expect(textOf({})).toContain('not a file of journeys');
});
