import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { readPage, withPage } from './page.ts';

const folder = mkdtempSync(join(tmpdir(), 'page-'));
let fetch: ReturnType<typeof withPage>;

beforeAll(() => {
  mkdirSync(join(folder, 'dist', 'assets'), { recursive: true });
  writeFileSync(join(folder, 'secret.txt'), 'secret');
  writeFileSync(join(folder, 'dist', 'index.html'), '<script>\r\n1\r\n</script><script type="module" src="a.js">');
  writeFileSync(join(folder, 'dist', 'assets', 'a-1.js'), 'run()');
  fetch = withPage(readPage(join(folder, 'dist')), () => new Response('api'));
});
afterAll(() => rmSync(folder, { recursive: true }));

const get = (address: string, headers = {}, method = 'GET') =>
  fetch(new Request(`http://127.0.0.1:5173${address}`, { headers, method }));

test('serves the page and its files, and leaves the rest to the API', async () => {
  const page = await get('/');
  expect(page.headers.get('content-type')).toBe('text/html; charset=utf-8');
  expect(page.headers.get('cache-control')).toBe('no-cache');
  const script = await get('/assets/a-1.js');
  expect(await script.text()).toBe('run()');
  expect(script.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
  expect(script.headers.get('cache-control')).toContain('immutable');
  expect(await (await get('/api/journeys')).text()).toBe('api');
  expect(await (await get('/', {}, 'HEAD')).text()).toBe('');
  expect((await get('/', {}, 'POST')).status).toBe(405);
});

test('allows the script written in the page by its content, also with line breaks of Windows', async () => {
  // The SHA-256 of "\n1\n", as browsers calculate it.
  expect((await get('/')).headers.get('content-security-policy')).toContain(
    "script-src 'self' 'sha256-PBL+VNcqg2ezLpeQ7yj8J15XmnKAnnIb2qth9B/WTJ4=';",
  );
});

test('gives no other file of this computer', async () => {
  for (const address of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/..%5csecret.txt', '/assets']) {
    expect((await get(address)).status, address).toBe(404);
  }
});

test('refuses to answer through a proxy', async () => {
  expect((await get('/', { 'x-forwarded-for': '192.0.2.1' })).status).toBe(403);
});

test('a link may open the page, but other websites get nothing', async () => {
  const from = (site: string, mode: string, dest: string) => ({
    'sec-fetch-site': site,
    'sec-fetch-mode': mode,
    'sec-fetch-dest': dest,
  });
  expect((await get('/', from('cross-site', 'navigate', 'document'))).status).toBe(200);
  expect((await get('/', from('none', 'navigate', 'document'))).status).toBe(200);
  expect((await get('/', from('cross-site', 'navigate', 'iframe'))).status).toBe(403);
  expect((await get('/assets/a-1.js', from('cross-site', 'no-cors', 'script'))).status).toBe(403);
  expect((await get('/assets/a-1.js', from('same-origin', 'cors', 'script'))).status).toBe(200);
  expect((await fetch(new Request('http://evil.test:5173/'))).status).toBe(403);
});
