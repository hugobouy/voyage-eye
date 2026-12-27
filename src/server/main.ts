import { serve } from '@hono/node-server';
import { app } from './app.ts';

// Local only: the server must not be reachable from the network.
serve({ fetch: app.fetch, hostname: '127.0.0.1', port: 8787 }, (address) => {
  console.log(`API on http://${address.address}:${address.port}`);
});
