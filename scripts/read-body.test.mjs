import { expect, test } from 'vitest';
import { readBody } from './read-body.mjs';

test('reads a whole answer', async () => {
  expect(String(await readBody(new Response('whole'), 5))).toBe('whole');
  expect(await readBody(new Response(null), 5)).toHaveLength(0);
});

test('stops a download that is too large, without waiting for its end', async () => {
  let isStopped = false;
  const endless = new ReadableStream({
    pull: (controller) => controller.enqueue(new Uint8Array(3)),
    cancel: () => {
      isStopped = true;
    },
  });
  await expect(readBody(new Response(endless), 5)).rejects.toThrow('larger than expected');
  expect(isStopped).toBe(true);
});
