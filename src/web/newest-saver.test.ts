import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createNewestSaver } from './newest-saver.ts';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** A server that answers when the test says so. */
function setUp() {
  const requests: { value: string; answer: PromiseWithResolvers<void> }[] = [];
  const onSettled = vi.fn();
  const saver = createNewestSaver('', {
    save(value) {
      const answer = Promise.withResolvers<void>();
      requests.push({ value, answer });
      return answer.promise;
    },
    onSettled,
  });
  return {
    ...saver,
    onSettled,
    sent: () => requests.map(({ value }) => value),
    async answer(index: number, error?: Error) {
      if (error) requests[index]?.answer.reject(error);
      else requests[index]?.answer.resolve();
      await vi.advanceTimersByTimeAsync(0);
    },
    pause: () => vi.advanceTimersByTimeAsync(500),
  };
}

it('sends typed text once, after a pause', async () => {
  const { change, sent, pause, answer, onSettled } = setUp();
  for (const text of ['P', 'Pa', 'Par']) {
    change(text);
    await vi.advanceTimersByTimeAsync(100);
  }
  expect(sent()).toEqual([]);
  await pause();
  expect(sent()).toEqual(['Par']);
  await answer(0);
  expect(onSettled.mock.calls).toEqual([[]]);
  await pause();
  expect(sent()).toHaveLength(1);
});

it('sends one request at a time, then only the newest value, also after a pause', async () => {
  const { change, sent, pause, answer, onSettled } = setUp();
  change('a');
  await pause();
  change('b');
  await pause();
  change('c');
  await pause();
  expect(sent()).toEqual(['a']);
  change('typing');
  await answer(0);
  expect(sent()).toEqual(['a', 'c']);
  expect(onSettled).not.toHaveBeenCalled();
  await answer(1);
  expect(sent()).toEqual(['a', 'c']);
  await pause();
  expect(sent()).toEqual(['a', 'c', 'typing']);
});

it('says when the newest value was not saved, and can send it again', async () => {
  const { change, flush, sent, pause, answer, onSettled } = setUp();
  change('a');
  await pause();
  change('b');
  await pause();
  // What failed is no longer wanted.
  await answer(0, new Error('first'));
  expect(onSettled).not.toHaveBeenCalled();
  const error = new Error('second');
  await answer(1, error);
  expect(onSettled.mock.calls).toEqual([[error]]);
  flush();
  await answer(2);
  expect(sent()).toEqual(['a', 'b', 'b']);
  expect(onSettled).toHaveBeenLastCalledWith();
});

it('sends what is left when the user leaves, in turn or at once, and nothing when all is saved', async () => {
  const { change, flush, flushAtOnce, sent, answer } = setUp();
  flush();
  flushAtOnce();
  expect(sent()).toEqual([]);
  change('a');
  flush();
  change('b');
  flush();
  expect(sent()).toEqual(['a']);
  // The page is closed: nobody will be there for the answer.
  flushAtOnce();
  expect(sent()).toEqual(['a', 'b']);
  await answer(0);
  await answer(1);
});

it('lets the next page wait until the last value is saved, or could not be', async () => {
  const { change, flush, answer } = setUp();
  const onDone = vi.fn();
  await flush();
  change('a');
  flush();
  change('b');
  flush().then(onDone);
  await answer(0);
  expect(onDone).not.toHaveBeenCalled();
  await answer(1, new Error('no answer'));
  expect(onDone).toHaveBeenCalledTimes(1);
});
