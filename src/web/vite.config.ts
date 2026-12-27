import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: { outDir: '../../dist', emptyOutDir: true },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // Pages of other local projects must not read journeys through this server.
    cors: false,
    // With the final slash, so that our own file api.ts is not sent to the server.
    proxy: { '/api/': 'http://127.0.0.1:8787' },
  },
});
