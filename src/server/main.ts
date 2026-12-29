import { startServer } from './serve.ts';

// The API alone, for `npm run dev`, where Vite serves the page. scripts/start.ts serves both.
startServer({
  port: Number(process.env.VOYAGE_EYE_API_PORT || 8787),
  onReady: (address) => console.log(`API on ${address}`),
});
