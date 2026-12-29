import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { LOCAL_NAMES, OWN_REQUESTS } from './app.ts';

type Fetch = (request: Request) => Response | Promise<Response>;

interface PageFile {
  body: Buffer<ArrayBuffer>;
  headers: Record<string, string>;
}

/** The files of the built page, by address. */
export type Page = ReadonlyMap<string, PageFile>;

const TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

/** Where the background map comes from: the only other computer that the page talks to. */
const MAP_SERVER = 'https://tiles.openfreemap.org';

/**
 * Reads the whole page, about 3 MB, into memory. So no address can lead to another file of this computer, and building
 * the page again does not disturb an app that is running.
 */
export function readPage(folder: string): Page {
  const files = new Map<string, PageFile>();
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    const address = `/${relative(folder, file).split(sep).join('/')}`;
    files.set(address, describeFile(address, readFileSync(file)));
  }
  const start = files.get('/index.html');
  if (!start) throw new Error(`No page in ${folder}`);
  return files.set('/', start);
}

/** Answers with the files of the page, and leaves the addresses of the API to `api`. */
export function withPage(page: Page, api: Fetch): Fetch {
  return (request) => {
    const { hostname, pathname } = new URL(request.url);
    if (pathname === '/api' || pathname.startsWith('/api/')) return api(request);
    // The same protections as in app.ts, but a link on another website may open the page, in a tab and not in a frame.
    if (!LOCAL_NAMES.has(hostname)) return refuse(403, 'Only for this computer');
    const isOpened =
      request.headers.get('sec-fetch-mode') === 'navigate' && request.headers.get('sec-fetch-dest') === 'document';
    if (!isOpened && !OWN_REQUESTS.has(request.headers.get('sec-fetch-site') ?? undefined)) {
      return refuse(403, 'Only for the page of this app');
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return refuse(405, 'Only for reading');
    const file = page.get(pathname);
    if (!file) return refuse(404, 'No such address');
    return new Response(request.method === 'HEAD' ? null : file.body, { headers: file.headers });
  };
}

function refuse(status: number, message: string): Response {
  return new Response(message, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}

function describeFile(address: string, body: Buffer<ArrayBuffer>): PageFile {
  const type = TYPES[extname(address)] ?? 'application/octet-stream';
  const headers: Record<string, string> = {
    'content-type': type,
    'content-length': String(body.length),
    'x-content-type-options': 'nosniff',
    'cross-origin-resource-policy': 'same-origin',
    // Vite puts a code made from the content in the names in "assets". The other names stay the same after an update.
    'cache-control': address.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache',
  };
  if (extname(address) === '.html') {
    headers['content-security-policy'] = contentPolicy(body.toString('utf8'));
    headers['cross-origin-opener-policy'] = 'same-origin';
    headers['referrer-policy'] = 'no-referrer';
  }
  return { body, headers };
}

/** What the page may load and run. The browser refuses everything else. */
function contentPolicy(html: string): string {
  // The script that sets the theme is written in the page itself, so it is allowed by its content. Browsers read a line
  // break of Windows as "\n".
  const scripts = [...html.replaceAll('\r\n', '\n').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    ([, script = '']) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`,
  );
  return [
    "default-src 'none'",
    `script-src ${["'self'", ...scripts].join(' ')}`,
    "worker-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' data: blob:",
    `connect-src 'self' ${MAP_SERVER}`,
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}
