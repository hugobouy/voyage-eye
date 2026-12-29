// Starts the finished app: builds the page, then serves it with the API at one address. Usage: npm start
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { type Page, readPage } from '../src/server/page.ts';
import { startServer } from '../src/server/serve.ts';

const root = join(import.meta.dirname, '..');

/** Built at each start, which takes about 3 seconds: simpler and safer than guessing whether something has changed. */
function buildPage(): Page {
  console.log('Preparing the page...');
  const vite = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
  // Without a shell, so that it is the same on Windows. Nothing else runs meanwhile: requests wait.
  const { status, stdout, stderr } = spawnSync(process.execPath, [vite, 'build', join(root, 'src', 'web')], {
    encoding: 'utf8',
  });
  if (status !== 0) {
    console.error(`${stdout}${stderr}\nThe page could not be prepared. Run npm install, then npm start again.`);
    process.exit(1);
  }
  return readPage(join(root, 'dist'));
}

startServer({
  port: Number(process.env.VOYAGE_EYE_PORT || 5173),
  loadPage: buildPage,
  onReady: (address) => {
    console.log(`Voyage Eye is ready. Open ${address} in your browser.`);
    console.log('Keep this window open while you use it. To stop: Ctrl-C.');
  },
});
