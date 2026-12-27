import { expect, test } from 'vitest';
import { app } from './app.ts';

test('health endpoint answers', async () => {
  const response = await app.request('/api/health');
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});
