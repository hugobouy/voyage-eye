import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { defineConfig } from 'vite';

const folder = new URL('../../exports/', import.meta.url);

export default defineConfig({
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  plugins: [
    {
      name: 'save-export',
      configureServer(server) {
        server.middlewares.use('/save/export-4k.mp4', async (request, response, next) => {
          if (request.method !== 'PUT') return next();
          try {
            await mkdir(folder, { recursive: true });
            await pipeline(request, createWriteStream(new URL('export-4k.mp4', folder)));
            response.statusCode = 204;
          } catch {
            response.statusCode = 500;
          }
          response.end();
        });
      },
    },
  ],
});
