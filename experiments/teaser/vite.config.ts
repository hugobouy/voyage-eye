import { createReadStream, createWriteStream, existsSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { defineConfig } from 'vite';

const folder = new URL('../../exports/teaser/', import.meta.url);

export default defineConfig({
  server: { host: '127.0.0.1', port: 5175, strictPort: true, cors: false },
  plugins: [
    {
      name: 'files',
      configureServer(server) {
        // Reads and saves files of exports/teaser. Only the last part of the address counts, so no other folder can be reached.
        server.middlewares.use('/files', async (request, response) => {
          const file = new URL(basename(new URL(request.url ?? '', 'http://localhost').pathname), folder);
          try {
            if (request.method === 'PUT') {
              await pipeline(request, createWriteStream(file));
              response.statusCode = 204;
            } else if (existsSync(file)) {
              const { size } = statSync(file);
              const range = /bytes=(\d+)-(\d*)/.exec(request.headers.range ?? '');
              const start = Number(range?.[1] ?? 0);
              const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
              response.statusCode = range ? 206 : 200;
              if (range) response.setHeader('content-range', `bytes ${start}-${end}/${size}`);
              response.setHeader('content-length', end - start + 1);
              return await pipeline(createReadStream(file, { start, end }), response);
            } else response.statusCode = 404;
          } catch {
            if (!response.headersSent) response.statusCode = 500;
          }
          response.end();
        });
      },
    },
  ],
});
