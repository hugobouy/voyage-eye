import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// These two settings are described in docs/in-depth/architecture.md.
const port = Number(process.env.VOYAGE_EYE_PORT || 5173);
const apiPort = Number(process.env.VOYAGE_EYE_API_PORT || 8787);

export default defineConfig({
  plugins: [react()],
  // The files of the brand, served as /logo.svg and so on, so that there is no second copy of them.
  publicDir: '../../docs/brand',
  build: { outDir: '../../dist', emptyOutDir: true },
  server: {
    host: '127.0.0.1',
    port,
    strictPort: true,
    // Pages of other local projects must not read journeys through this server.
    cors: false,
    // Nor may another website show the page in a frame, to trick the user into clicking on it.
    headers: { 'content-security-policy': "frame-ancestors 'none'" },
    // With the final slash, so that our own file api.ts is not sent to the server.
    proxy: { '/api/': `http://127.0.0.1:${apiPort}` },
  },
});
